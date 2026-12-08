<?php

namespace App\Http\Controllers;

use App\Events\FileUploaded;
use App\Jobs\ScanFileWithClamAV;
use App\Models\File;
use App\Models\FileScan;
use App\Models\Link;
use App\Models\LinkRecipient;
use App\Models\PondDailyDownload;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

/**
 * Public access to a link, without signing in.
 *
 * What is allowed is decided by the link itself through can_download and
 * can_upload, not by the route that was called. Both /shares/{token} and
 * /uploads/{token} end up here.
 */
class PublicLinkController extends Controller
{
    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    /**
     * The recipient the called token belongs to, or null for the general
     * link. Resolved once per request.
     */
    private ?LinkRecipient $recipient = null;

    /**
     * Resolves a token.
     *
     * A token is either the address of the link itself or the personal
     * address of a recipient; both point at the same link, the personal one
     * also carries the attribution. Revoked recipients are treated as if
     * their token did not exist.
     */
    private function findOrFail(string $token): Link
    {
        $link = Link::where('token', $token)->first();

        if ($link !== null) {
            return $link;
        }

        $recipient = LinkRecipient::where('token', $token)
            ->whereNull('revoked_at')
            ->with('link')
            ->first();

        abort_if($recipient === null || $recipient->link === null, 404);

        $this->recipient = $recipient;

        return $recipient->link;
    }

    private function findUsableOrFail(string $token): Link
    {
        $link = $this->findOrFail($token);

        abort_if($link->isExpired(), 404);

        return $link;
    }

    /** Who is accessing the link; empty for the general link. */
    private function recipientLabel(): ?string
    {
        return $this->recipient?->label();
    }

    private function isUnlocked(Request $request, Link $link): bool
    {
        return ! $link->isPasswordProtected()
            || $request->session()->get($link->sessionUnlockKey(), false) === true;
    }

    private function uploaderName(Request $request, Link $link): ?string
    {
        return $request->session()->get($link->sessionUploaderKey());
    }

    /**
     * Canonical address of a link: /shares for links that allow downloads,
     * /uploads for upload-only links.
     */
    private function routeFor(Link $link, string $token): string
    {
        // With the called token, not the one of the link — otherwise a
        // recipient loses their attribution after entering the password.
        return $link->allowsDownload()
            ? route('shares.show', ['token' => $token])
            : route('uploads.show', ['token' => $token]);
    }

    // ------------------------------------------------------------------
    // Display
    // ------------------------------------------------------------------

    public function show(Request $request, string $token)
    {
        $link = $this->findOrFail($token);

        if ($link->isExpired()) {
            return Inertia::render(
                $link->allowsDownload() ? 'public/share-expired' : 'public/upload/upload-expired'
            );
        }

        if (! $this->isUnlocked($request, $link)) {
            // Sender, pond and validity are shown on the password page, so
            // visitors see where the link comes from before typing.
            return Inertia::render(
                $link->allowsDownload() ? 'public/share-password' : 'public/upload/upload-password',
                [
                    'token' => $token,
                    'pond_name' => $link->pond?->name,
                    'owner_name' => $link->pond?->user?->name,
                    'expires_at' => $link->expires_at,
                ]
            );
        }

        // Personal link: record the access.
        if ($this->recipient !== null) {
            $this->recipient->recordOpen();
        }

        // Whoever may upload has to say who they are; the answer ends up in
        // File.uploaded_by. Personal links ask as well, with the name
        // prefilled — a forwarded link would otherwise credit a colleague's
        // uploads to the original recipient.
        if ($link->allowsUpload() && $this->uploaderName($request, $link) === null) {
            return Inertia::render('public/upload/upload-uploader', [
                'token' => $token,
                'suggested' => $this->recipient?->name ?: $this->recipient?->email,
                'recipient' => $this->recipient?->email,
            ]);
        }

        $pond = $link->pond;

        // Upload-only link.
        if (! $link->allowsDownload()) {
            return Inertia::render('public/upload/upload-form', [
                'token' => $token,
                'pond' => ['id' => $pond->id, 'name' => $pond->name],
                'upload_link' => [
                    'id' => $link->id,
                    'name' => $link->name,
                    'expires_at' => $link->expires_at,
                ],
            ]);
        }

        $files = $pond->files->map(function ($file) {
            $fullPath = Storage::disk('local')->path($file->path);

            return [
                'id' => $file->id,
                'name' => $file->name,
                'folder' => $file->folder(),
                'extension' => $file->extension,
                'mime_type' => $file->mime_type,
                'previewable' => $file->isPreviewable(),
                'scan_status' => $file->scan_status,
                'size' => file_exists($fullPath) ? filesize($fullPath) : 0,
            ];
        });

        return Inertia::render('public/show', [
            'token' => $token,
            'pond' => [
                'id' => $pond->id,
                'name' => $pond->name,
                'owner_name' => $pond->user?->name,
                'file_count' => $files->count(),
                'total_size_bytes' => $files->sum('size'),
                // For the line "all files scanned for viruses".
                'all_scanned' => $files->every(fn ($file) => $file['scan_status'] === 'clean'),
            ],
            'files' => $files,
            // A link may allow uploads on top of downloads; the page then
            // shows an upload area below the file list.
            'can_upload' => $link->allowsUpload(),
            'uploader_name' => $this->uploaderName($request, $link),
            'link' => [
                'name' => $link->name,
                'expires_at' => $link->expires_at,
            ],
        ]);
    }

    public function verifyPassword(Request $request, string $token)
    {
        $link = $this->findOrFail($token);

        if ($link->isExpired() || ! $link->isPasswordProtected()) {
            return redirect($this->routeFor($link, $token));
        }

        $data = $request->validate(['password' => 'required|string']);

        if (! Hash::check($data['password'], $link->password_hash)) {
            return back()->withErrors(['password' => __('The provided password is incorrect.')]);
        }

        $request->session()->put($link->sessionUnlockKey(), true);

        return redirect($this->routeFor($link, $token));
    }

    public function storeUploaderName(Request $request, string $token)
    {
        $link = $this->findOrFail($token);

        $data = $request->validate(['uploader_name' => 'required|string|max:255']);

        $request->session()->put($link->sessionUploaderKey(), $data['uploader_name']);

        return redirect($this->routeFor($link, $token));
    }

    // ------------------------------------------------------------------
    // Download
    // ------------------------------------------------------------------

    public function downloadFile(Request $request, string $token, File $file)
    {
        $link = $this->findUsableOrFail($token);

        abort_unless($link->allowsDownload(), 403, 'Unauthorized');

        if (! $this->isUnlocked($request, $link)) {
            return redirect($this->routeFor($link, $token));
        }

        abort_unless($file->pond_id === $link->pond_id, 403, 'Unauthorized');

        // The interface greys out the button, but the address can be called
        // without it.
        abort_if($file->scan_status === 'infected', 403, __('This file is infected.'));

        $link->incrementDownloadCount();
        $this->incrementDailyDownloadCount($link->pond_id);

        $fullPath = Storage::disk('local')->path($file->path);
        abort_unless(file_exists($fullPath), 404, __('File not found'));

        return response()->download($fullPath, $file->name.'.'.$file->extension);
    }

    public function downloadZip(Request $request, string $token)
    {
        $link = $this->findUsableOrFail($token);

        abort_unless($link->allowsDownload(), 403, 'Unauthorized');

        if (! $this->isUnlocked($request, $link)) {
            return redirect($this->routeFor($link, $token));
        }

        $pond = $link->pond;

        // Infected files stay out of the archive.
        $filesQuery = $pond->files()->where('scan_status', '!=', 'infected');
        $fileIds = $request->query('file_ids');

        if (! empty($fileIds) && is_array($fileIds)) {
            $validatedIds = array_values(array_filter(array_map('intval', $fileIds), fn ($id) => $id > 0));
            $filesQuery->whereIn('id', $validatedIds);
        }

        // Optionally pack a single folder, subfolders included. The value
        // comes from the client and is sanitised.
        $folder = File::sanitizeRelativePath($request->query('folder'));

        if ($folder !== null) {
            $filesQuery->where('relative_path', 'like', $folder.'%');
        }

        $tempZipPath = tempnam(sys_get_temp_dir(), 'link_'.$link->id.'_').'.zip';

        $zip = new \ZipArchive;
        if ($zip->open($tempZipPath, \ZipArchive::CREATE) !== true) {
            abort(500, __('Could not create zip file'));
        }

        foreach ($filesQuery->get() as $file) {
            $fullPath = Storage::disk('local')->path($file->path);
            if (file_exists($fullPath)) {
                // For a folder download the folder is the archive root.
                $entry = $folder !== null
                    ? substr($file->archivePath(), strlen($folder))
                    : $file->archivePath();

                $zip->addFile($fullPath, $entry);
            }
        }

        $leer = $zip->numFiles === 0;

        $zip->close();

        // ZipArchive does not write an archive without entries, so the
        // download would run against a file that does not exist.
        if ($leer) {
            @unlink($tempZipPath);

            return redirect($this->routeFor($link, $token))
                ->with('error', __('There are no files to download.'));
        }

        $link->incrementDownloadCount();
        $this->incrementDailyDownloadCount($link->pond_id);

        $downloadName = $folder !== null
            ? basename(rtrim($folder, '/')).'.zip'
            : ($pond->name ?: 'pond_'.$pond->id).'.zip';

        return response()
            ->download($tempZipPath, $downloadName)
            ->deleteFileAfterSend(true);
    }

    public function previewFile(Request $request, string $token, File $file)
    {
        $link = $this->findUsableOrFail($token);

        abort_unless($link->allowsDownload(), 403, 'Unauthorized');

        if (! $this->isUnlocked($request, $link)) {
            return redirect($this->routeFor($link, $token));
        }

        abort_unless($file->pond_id === $link->pond_id, 403, 'Unauthorized');
        abort_unless($file->isPreviewable(), 403, __('File is not previewable'));

        $fullPath = Storage::disk('local')->path($file->path);
        abort_unless(file_exists($fullPath), 404, __('File not found'));

        return response()->file($fullPath, [
            'Content-Type' => $file->mime_type,
            'Content-Disposition' => 'inline; filename="'.$file->name.'.'.$file->extension.'"',
        ]);
    }

    // ------------------------------------------------------------------
    // Upload
    // ------------------------------------------------------------------

    public function handleUpload(Request $request, string $token)
    {
        $link = $this->findUsableOrFail($token);

        abort_unless($link->allowsUpload(), 403, 'Unauthorized');

        if (! $this->isUnlocked($request, $link)) {
            return response()->json(['error' => 'Unauthorized'], 401);
        }

        $maxBytes = min(
            $this->convertToBytes(ini_get('upload_max_filesize')),
            $this->convertToBytes(ini_get('post_max_size'))
        );

        // For files, max: counts kilobytes, not bytes.
        $request->validate(
            [
                'file' => 'required',
                'file.*' => 'file|max:'.(int) ($maxBytes / 1024),
                // Folder paths alongside the files, in the same order.
                'paths' => 'sometimes|array',
                'paths.*' => 'nullable|string|max:1024',
            ],
            [
                'file.*.uploaded' => __(
                    'The file could not be uploaded. It is probably larger than the server limit of :limit.',
                    ['limit' => $this->formatBytes($maxBytes)]
                ),
                'file.*.max' => __(
                    'The file is larger than the allowed limit of :limit.',
                    ['limit' => $this->formatBytes($maxBytes)]
                ),
            ]
        );

        $pond = $link->pond;
        $uploaderName = $this->uploaderName($request, $link);

        $files = $request->file('file');
        if (! is_array($files)) {
            $files = [$files];
        }

        $rawPaths = $request->input('paths', []);
        $uploaded = [];

        foreach ($files as $index => $file) {
            // Storage stays flat; only the structure is carried along.
            $relativePath = File::sanitizeRelativePath($rawPaths[$index] ?? null);

            $storedPath = $file->store('ponds/'.$pond->id, 'local');

            $newFile = File::create([
                'pond_id' => $pond->id,
                'name' => pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME),
                'relative_path' => $relativePath,
                'extension' => $file->getClientOriginalExtension(),
                'mime_type' => $file->getMimeType(),
                'path' => $storedPath,
                'size' => $file->getSize(),
                'user_id' => null,
                'uploaded_by' => $uploaderName,
                'scan_status' => 'pending',
            ]);

            $uploaded[] = [
                'id' => $newFile->id,
                'name' => $newFile->name,
                'extension' => $newFile->extension,
                'size' => $newFile->size,
            ];

            $link->incrementUploadCount();

            broadcast(new FileUploaded($newFile->id, $pond->id, 'external'))->toOthers();

            $scan = FileScan::create(['file_id' => $newFile->id, 'status' => 'pending']);

            ScanFileWithClamAV::dispatch($newFile->id, $scan->id)->delay(now()->addSeconds(2));
        }

        return response()->json([
            'success' => true,
            'message' => __('Files uploaded successfully.'),
            'files' => $uploaded,
        ]);
    }

    /**
     * Removes an externally uploaded file again.
     *
     * Only allowed for whoever uploaded it in the same session.
     */
    public function deleteUploadedFile(Request $request, string $token, File $file)
    {
        $link = $this->findOrFail($token);

        abort_unless($link->allowsUpload(), 403, 'Unauthorized action.');
        abort_unless($file->pond_id === $link->pond_id, 403, 'Unauthorized action.');

        $uploaderName = $this->uploaderName($request, $link);
        abort_unless($uploaderName !== null && $file->uploaded_by === $uploaderName, 403, 'Unauthorized action.');

        Storage::disk('local')->delete($file->path);
        $file->delete();

        return response()->json([
            'success' => true,
            'message' => __('File deleted successfully.'),
        ]);
    }

    // ------------------------------------------------------------------
    // Internal
    // ------------------------------------------------------------------

    private function incrementDailyDownloadCount(int $pondId): void
    {
        $today = Carbon::today()->toDateString();

        $updated = PondDailyDownload::where('pond_id', $pondId)
            ->whereDate('date', $today)
            ->increment('download_count');

        if ($updated === 0) {
            try {
                PondDailyDownload::create([
                    'pond_id' => $pondId,
                    'date' => $today,
                    'download_count' => 1,
                ]);
            } catch (\Illuminate\Database\UniqueConstraintViolationException $e) {
                PondDailyDownload::where('pond_id', $pondId)
                    ->whereDate('date', $today)
                    ->increment('download_count');
            }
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

    private function convertToBytes(string $value): int
    {
        $value = trim($value);
        $unit = strtolower($value[strlen($value) - 1]);
        $number = (int) $value;

        return match ($unit) {
            'g' => $number * 1024 ** 3,
            'm' => $number * 1024 ** 2,
            'k' => $number * 1024,
            default => $number,
        };
    }
}
