<?php

namespace App\Services;

use App\Events\FileUploaded;
use App\Jobs\ScanFileWithClamAV;
use App\Models\File;
use App\Models\FileScan;
use App\Models\Pond;
use App\Models\SystemSetting;
use App\Models\UploadSession;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Chunked transfer of large files, in three steps:
 *
 *   1. begin()    — open a session, check the quota against the *announced* size
 *   2. append()   — add a chunk to the part file, check the offset
 *   3. finish()   — turn the part file into a real file, check the quota
 *                   against the *actual* size, start the virus scan
 *
 * Without the second quota check the limit could be bypassed by announcing
 * a small size and then sending more.
 *
 * The virus scan only runs in finish(), never on single chunks — half an
 * archive says nothing about its content.
 */
class ChunkedUploadService
{
    /**
     * Opens a session.
     *
     * @param  array{filename:string, size:int, mime_type?:string, relative_path?:string}  $meta
     *
     * @throws RuntimeException if the file is too large or the quota is
     *                          not sufficient
     */
    public function begin(
        Pond $pond,
        array $meta,
        ?int $userId = null,
        ?int $linkId = null,
        ?string $uploadedBy = null,
    ): UploadSession {
        $size = (int) $meta['size'];
        $maxBytes = SystemSetting::maxUploadBytes();

        if ($size <= 0) {
            throw new RuntimeException(__('The file is empty.'));
        }

        if ($size > $maxBytes) {
            throw new RuntimeException(__(
                'The file is larger than the allowed limit of :limit.',
                ['limit' => $this->formatBytes($maxBytes)]
            ));
        }

        // Quota against the announced size. Running transfers of the same
        // user count towards it, otherwise several parallel uploads could
        // exceed the limit together.
        $this->assertQuotaAllows($pond, $userId, $size);

        $session = UploadSession::create([
            'token' => UploadSession::generateToken(),
            'pond_id' => $pond->id,
            'user_id' => $userId,
            'link_id' => $linkId,
            'uploaded_by' => $uploadedBy,
            'filename' => $meta['filename'],
            'relative_path' => File::sanitizeRelativePath($meta['relative_path'] ?? null),
            'mime_type' => $meta['mime_type'] ?? null,
            'expected_size' => $size,
            'received_bytes' => 0,
            'status' => UploadSession::STATUS_PENDING,
            'expires_at' => now()->addHours(UploadSession::LIFETIME_HOURS),
        ]);

        // Create an empty part file so append() always has something to
        // write to.
        Storage::disk('local')->put($session->partPath(), '');

        return $session;
    }

    /**
     * Appends one chunk.
     *
     * @return int the new offset
     *
     * @throws RuntimeException on an offset mismatch or an overflow
     */
    public function append(UploadSession $session, UploadedFile $chunk, int $offset): int
    {
        if ($session->status !== UploadSession::STATUS_PENDING) {
            throw new RuntimeException(__('This upload has already been completed.'));
        }

        if ($session->isExpired()) {
            throw new RuntimeException(__('This upload has expired.'));
        }

        // The file on disk decides, not the counter.
        $actual = $session->partSize();

        if ($offset !== $actual) {
            // The client is out of sync. Instead of silently writing
            // something wrong, it is told the correct offset and can carry
            // on from there.
            throw new OffsetMismatch($actual);
        }

        $chunkSize = $chunk->getSize() ?: 0;

        if ($actual + $chunkSize > $session->expected_size) {
            throw new RuntimeException(__('The upload exceeds the announced file size.'));
        }

        $target = Storage::disk('local')->path($session->partPath());
        $source = $chunk->getRealPath();

        $in = fopen($source, 'rb');
        $out = fopen($target, 'ab');

        if ($in === false || $out === false) {
            throw new RuntimeException(__('Could not write the uploaded chunk.'));
        }

        try {
            stream_copy_to_stream($in, $out);
        } finally {
            fclose($in);
            fclose($out);
        }

        $session->received_bytes = $session->partSize();
        $session->expires_at = now()->addHours(UploadSession::LIFETIME_HOURS);
        $session->save();

        return $session->received_bytes;
    }

    /**
     * Completes the transfer and creates the file.
     *
     * @throws RuntimeException if incomplete or over quota
     */
    public function finish(UploadSession $session): File
    {
        if ($session->status === UploadSession::STATUS_COMPLETED) {
            throw new RuntimeException(__('This upload has already been completed.'));
        }

        $actualSize = $session->partSize();

        if ($actualSize !== $session->expected_size) {
            throw new RuntimeException(__(
                'The upload is incomplete: :received of :expected bytes.',
                ['received' => $actualSize, 'expected' => $session->expected_size]
            ));
        }

        // Second quota check, this time against the actual size. The
        // running session itself is not counted.
        $this->assertQuotaAllows(
            $session->pond,
            $session->user_id,
            $actualSize,
            ignoreSessionId: $session->id,
        );

        $pond = $session->pond;
        $extension = pathinfo($session->filename, PATHINFO_EXTENSION);
        $basename = pathinfo($session->filename, PATHINFO_FILENAME);

        // Final location, flat: the folder structure lives in
        // relative_path, not in the file system.
        $finalPath = 'ponds/'.$pond->id.'/'.Str::random(40)
            .($extension !== '' ? '.'.$extension : '');

        Storage::disk('local')->move($session->partPath(), $finalPath);

        $file = File::create([
            'pond_id' => $pond->id,
            'user_id' => $session->user_id,
            'uploaded_by' => $session->uploaded_by ?? '',
            'name' => $basename,
            'relative_path' => $session->relative_path,
            'extension' => $extension,
            'path' => $finalPath,
            'mime_type' => $session->mime_type ?: 'application/octet-stream',
            'size' => $actualSize,
            'scan_status' => 'pending',
        ]);

        $session->status = UploadSession::STATUS_COMPLETED;
        $session->save();

        broadcast(new FileUploaded(
            $file->id,
            $pond->id,
            $session->user_id ? 'owner' : 'external',
        ))->toOthers();

        // Only now scan, on the complete file.
        $scan = FileScan::create(['file_id' => $file->id, 'status' => 'pending']);
        ScanFileWithClamAV::dispatch($file->id, $scan->id)->delay(now()->addSeconds(2));

        return $file;
    }

    /**
     * Is the pond owner's quota sufficient?
     *
     * Always measured against the owner of the pond, never the uploader —
     * an external upload has no account behind it and could otherwise
     * bypass the quota.
     */
    private function assertQuotaAllows(
        Pond $pond,
        ?int $userId,
        int $additionalBytes,
        ?int $ignoreSessionId = null,
    ): void {
        $owner = $pond->user;

        if ($owner === null) {
            return;
        }

        // null means unlimited; 0 means "nothing allowed" and is not read
        // as unlimited here.
        if ($owner->quota_bytes === null) {
            return;
        }

        $used = $owner->usedQuota();

        // Count transfers that are reserved and still running.
        $reserved = UploadSession::query()
            ->where('status', UploadSession::STATUS_PENDING)
            ->whereHas('pond', fn ($q) => $q->where('user_id', $owner->id))
            ->when($ignoreSessionId, fn ($q) => $q->where('id', '!=', $ignoreSessionId))
            ->sum('expected_size');

        if ($used + $reserved + $additionalBytes > $owner->quota_bytes) {
            $remaining = max(0, $owner->quota_bytes - $used - $reserved);

            throw new RuntimeException(__(
                'Not enough storage left. Remaining: :remaining.',
                ['remaining' => $this->formatBytes($remaining)]
            ));
        }
    }

    private function formatBytes(int $bytes): string
    {
        if ($bytes >= 1024 ** 3) {
            return round($bytes / 1024 ** 3, 1).' GB';
        }
        if ($bytes >= 1024 ** 2) {
            return round($bytes / 1024 ** 2, 1).' MB';
        }
        if ($bytes >= 1024) {
            return round($bytes / 1024, 1).' KB';
        }

        return $bytes.' B';
    }
}
