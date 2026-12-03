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
 * Stückweise Übertragung grosser Dateien.
 *
 * Der Ablauf in drei Schritten:
 *
 *   1. begin()    — Sitzung anlegen, Quota gegen die *behauptete* Grösse prüfen
 *   2. append()   — Stück an die Teildatei hängen, Offset prüfen
 *   3. finish()   — Teildatei zur echten Datei machen, Quota gegen die
 *                   *tatsächliche* Grösse prüfen, Virenscan anstossen
 *
 * Die doppelte Quota-Prüfung ist kein Übereifer: Ohne sie liesse sich das
 * Kontingent umgehen, indem beim Start eine kleine Grösse behauptet und
 * anschliessend mehr geschickt wird.
 *
 * Der Virenscan läuft erst in finish(), nie auf einzelnen Stücken — ein
 * halbes Archiv sagt nichts über seinen Inhalt.
 */
class ChunkedUploadService
{
    /**
     * Sitzung eröffnen.
     *
     * @param  array{filename:string, size:int, mime_type?:string, relative_path?:string}  $meta
     *
     * @throws RuntimeException wenn die Datei zu gross ist oder das
     *                          Kontingent nicht reicht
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

        // Quota gegen die behauptete Grösse. Laufende Übertragungen desselben
        // Nutzers zählen mit, sonst liessen sich mehrere parallele Uploads
        // starten, die zusammen das Kontingent sprengen.
        $this->assertQuotaAllows($pond, $userId, $size);

        $session = UploadSession::create([
            'token'          => UploadSession::generateToken(),
            'pond_id'        => $pond->id,
            'user_id'        => $userId,
            'link_id'        => $linkId,
            'uploaded_by'    => $uploadedBy,
            'filename'       => $meta['filename'],
            'relative_path'  => File::sanitizeRelativePath($meta['relative_path'] ?? null),
            'mime_type'      => $meta['mime_type'] ?? null,
            'expected_size'  => $size,
            'received_bytes' => 0,
            'status'         => UploadSession::STATUS_PENDING,
            'expires_at'     => now()->addHours(UploadSession::LIFETIME_HOURS),
        ]);

        // Leere Teildatei anlegen, damit append() immer anhängen kann.
        Storage::disk('local')->put($session->partPath(), '');

        return $session;
    }

    /**
     * Ein Stück anhängen.
     *
     * @return int neuer Offset
     *
     * @throws RuntimeException bei Offset-Abweichung oder Überlauf
     */
    public function append(UploadSession $session, UploadedFile $chunk, int $offset): int
    {
        if ($session->status !== UploadSession::STATUS_PENDING) {
            throw new RuntimeException(__('This upload has already been completed.'));
        }

        if ($session->isExpired()) {
            throw new RuntimeException(__('This upload has expired.'));
        }

        // Massgeblich ist die Datei auf der Platte, nicht der Zähler.
        $actual = $session->partSize();

        if ($offset !== $actual) {
            // Der Client ist nicht synchron. Statt stillschweigend etwas
            // Falsches zu schreiben, bekommt er den richtigen Offset genannt
            // und kann dort fortsetzen.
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
     * Übertragung abschliessen und die Datei anlegen.
     *
     * @throws RuntimeException wenn unvollständig oder Quota überschritten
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

        // Zweite Quota-Prüfung, diesmal gegen die tatsächliche Grösse. Die
        // laufende Sitzung selbst wird dabei nicht mitgezählt.
        $this->assertQuotaAllows(
            $session->pond,
            $session->user_id,
            $actualSize,
            ignoreSessionId: $session->id,
        );

        $pond = $session->pond;
        $extension = pathinfo($session->filename, PATHINFO_EXTENSION);
        $basename = pathinfo($session->filename, PATHINFO_FILENAME);

        // Endgültiger Ablageort — flach, wie bei den Einzel-Uploads. Die
        // Ordnerstruktur steckt in relative_path, nicht im Dateisystem.
        $finalPath = 'ponds/' . $pond->id . '/' . Str::random(40)
            . ($extension !== '' ? '.' . $extension : '');

        Storage::disk('local')->move($session->partPath(), $finalPath);

        $file = File::create([
            'pond_id'       => $pond->id,
            'user_id'       => $session->user_id,
            'uploaded_by'   => $session->uploaded_by ?? '',
            'name'          => $basename,
            'relative_path' => $session->relative_path,
            'extension'     => $extension,
            'path'          => $finalPath,
            'mime_type'     => $session->mime_type ?: 'application/octet-stream',
            'size'          => $actualSize,
            'scan_status'   => 'pending',
        ]);

        $session->status = UploadSession::STATUS_COMPLETED;
        $session->save();

        broadcast(new FileUploaded(
            $file->id,
            $pond->id,
            $session->user_id ? 'owner' : 'external',
        ))->toOthers();

        // Erst jetzt scannen — auf der vollständigen Datei.
        $scan = FileScan::create(['file_id' => $file->id, 'status' => 'pending']);
        ScanFileWithClamAV::dispatch($file->id, $scan->id)->delay(now()->addSeconds(2));

        return $file;
    }

    /**
     * Reicht das Kontingent des Pond-Eigentümers?
     *
     * Bemessen wird immer am Eigentümer des Ponds, nicht am Hochladenden —
     * sonst könnte ein externer Upload das Kontingent umgehen, weil hinter
     * ihm kein Konto steht.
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

        // null heisst unbegrenzt (siehe Phase 6.4). 0 bedeutet "nichts
        // erlaubt" und wird hier bewusst nicht als unbegrenzt gelesen.
        if ($owner->quota_bytes === null) {
            return;
        }

        $used = $owner->usedQuota();

        // Bereits reservierte, noch laufende Übertragungen mitzählen.
        $reserved = UploadSession::query()
            ->where('status', UploadSession::STATUS_PENDING)
            ->whereHas('pond', fn($q) => $q->where('user_id', $owner->id))
            ->when($ignoreSessionId, fn($q) => $q->where('id', '!=', $ignoreSessionId))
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
            return round($bytes / 1024 ** 3, 1) . ' GB';
        }
        if ($bytes >= 1024 ** 2) {
            return round($bytes / 1024 ** 2, 1) . ' MB';
        }
        if ($bytes >= 1024) {
            return round($bytes / 1024, 1) . ' KB';
        }

        return $bytes . ' B';
    }
}
