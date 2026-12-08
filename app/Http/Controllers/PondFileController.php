<?php

namespace App\Http\Controllers;

use App\Events\FileUploaded;
use App\Jobs\ScanFileWithClamAV;
use App\Models\File;
use App\Models\FileScan;
use App\Models\Pond;
use App\Services\ActivityLogger;
use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
// Events
use Illuminate\Support\Facades\Storage;

class PondFileController extends Controller
{
    use AuthorizesRequests;

    private function convertToBytes($value)
    {
        $value = trim($value);
        $last = strtolower($value[strlen($value) - 1]);
        $value = (int) $value;

        switch ($last) {
            case 'g':
                $value *= 1024;
            case 'm':
                $value *= 1024;
            case 'k':
                $value *= 1024;
        }

        return $value;
    }

    public function store(Request $request, Pond $pond)
    {
        $this->authorize('uploadFiles', $pond);

        $maxUpload = $this->convertToBytes(ini_get('upload_max_filesize'));
        $postMax = $this->convertToBytes(ini_get('post_max_size'));

        $maxBytes = min($maxUpload, $postMax);

        // When PHP discarded the upload itself (file larger than
        // upload_max_filesize, POST larger than post_max_size, more files
        // than max_file_uploads), Laravel only reports "failed to upload",
        // which does not say what went wrong. Hence a message of our own
        // that names the limit.
        $request->validate(
            [
                'files.*' => 'required|file|max:'.(int) ($maxBytes / 1024),
                // Folder paths arrive alongside the files, in the same
                // order. Empty means the file sits directly in the pond.
                'paths' => 'sometimes|array',
                'paths.*' => 'nullable|string|max:1024',
            ],
            [
                'files.*.uploaded' => __(
                    'The file could not be uploaded. It is probably larger than the server limit of :limit.',
                    ['limit' => $this->formatBytes($maxBytes)]
                ),
                'files.*.max' => __(
                    'The file is larger than the allowed limit of :limit.',
                    ['limit' => $this->formatBytes($maxBytes)]
                ),
            ]
        );

        // An empty POST despite sent files points at post_max_size being
        // exceeded — PHP then discards the whole body, fields included.
        if ($request->hasHeader('Content-Length')
            && (int) $request->header('Content-Length') > 0
            && empty($request->file('files'))
            && empty($request->all())) {
            return response()->json([
                'success' => false,
                'message' => __(
                    'The upload exceeded the server limit of :limit for a single request.',
                    ['limit' => $this->formatBytes($postMax)]
                ),
            ], 413);
        }

        // Check if user has enough quota
        $user = Auth::user();

        // Calculate total upload size
        $uploadFiles = $request->file('files', []);
        $newBytes = 0;
        foreach ($uploadFiles as $file) {
            $newBytes += $file->getSize();
        }

        // Is the quota sufficient? canStore() knows the unlimited case
        // (quota_bytes === null) and decides in one place.
        if (! $user->canStore($newBytes)) {
            return response()->json([
                'success' => false,
                'message' => __('You do not have enough quota to upload these files. Remaining quota: :remaining bytes', ['remaining' => $user->QuotaRemaining() ?? 0]),
            ], 422);
        }

        $saved = [];

        // Folder paths delivered by the client, matched up by index.
        $rawPaths = $request->input('paths', []);

        // Store each file
        foreach ($uploadFiles as $index => $file) {
            // Storage stays flat, only the logical structure is carried
            // along. The value comes from the client and is sanitised.
            $relativePath = File::sanitizeRelativePath($rawPaths[$index] ?? null);

            $path = $file->store("ponds/{$pond->id}", 'local');

            $originalName = $file->getClientOriginalName();
            $extension = $file->getClientOriginalExtension();
            $mimeType = $file->getClientMimeType();
            $sizeInBytes = $file->getSize();

            $newFile = File::create([
                'pond_id' => $pond->id,
                'user_id' => Auth::id(),
                'uploaded_by' => '', // Empty because uploaded by pond owner
                'name' => pathinfo($originalName, PATHINFO_FILENAME),
                'relative_path' => $relativePath,
                'extension' => $extension,
                'path' => $path,
                'mime_type' => $mimeType,
                'size' => $sizeInBytes,
                'scan_status' => 'pending',
            ]);

            broadcast(new FileUploaded($newFile->id, $pond->id, 'owner'))->toOthers();
            // FileUploaded::dispatch($newFile->id, $pond->id, "owner");

            $saved[] = [
                'id' => $newFile->id,
                'name' => $newFile->name.'.'.$newFile->extension,
                'human_size' => $this->formatBytes($newFile->size),
                'uploaded_at' => $newFile->created_at,
                'uploader' => optional($newFile->user)->name ?? null,
                'extension' => $newFile->extension,
                'mime_type' => $newFile->mime_type,
                'path' => $path,
                'previewable' => $newFile->isPreviewable(),
                'preview_url' => route('files.preview', ['file' => $newFile->id]),
                'size' => $newFile->size,
                'scan_status' => $newFile->scan_status,
            ];

            $scan = FileScan::create([
                'file_id' => $newFile->id,
                'status' => 'pending',
            ]);

            ScanFileWithClamAV::dispatch(
                $newFile->id,
                $scan->id
            )->delay(now()->addSeconds(2));

        }

        if (! empty($saved)) {
            $count = count($saved);
            ActivityLogger::log(
                Auth::id(),
                'file_uploaded',
                'Uploaded '.$count.' file(s) to pond "'.$pond->name.'"',
                ['pond_id' => $pond->id, 'count' => $count]
            );
        }

        return response()->json([
            'success' => true,
            'files' => $saved,
            'pond_size_bytes' => $pond->activeFilesSize(),
        ]);
    }

    private function formatBytes(int $bytes): string
    {
        if ($bytes >= 1024 * 1024 * 1024) {
            return number_format($bytes / (1024 * 1024 * 1024), 2, ',', '.').' GB';
        }

        if ($bytes >= 1024 * 1024) {
            return number_format($bytes / (1024 * 1024), 1, ',', '.').' MB';
        }

        if ($bytes >= 1024) {
            return number_format($bytes / 1024, 1, ',', '.').' KB';
        }

        return $bytes.' B';
    }

    public function download(File $file)
    {
        $this->authorize('download', $file);

        // Not even when signed in: the interface relies on nobody calling
        // the address directly.
        abort_if($file->scan_status === 'infected', 403, __('This file is infected.'));

        $fullPath = Storage::disk('local')->path($file->path);
        if (! file_exists($fullPath)) {
            abort(404, __('File not found'));
        }

        $realFilename = $file->name.'.'.$file->extension;

        return response()->download($fullPath, $realFilename);
    }

    public function downloadZip(Request $request, Pond $pond)
    {
        $this->authorize('download', $pond);

        // Optionally pack a single folder. The value comes from the client
        // and goes through the same sanitising as on upload.
        $folder = File::sanitizeRelativePath($request->query('folder'));

        $query = $pond->files()->where('scan_status', '!=', 'infected');

        if ($folder !== null) {
            // Subfolders belong to it: "assets/" also catches
            // "assets/logos/".
            $query->where('relative_path', 'like', $folder.'%');
        }

        $files = $query->get();

        $tempZipPath = tempnam(sys_get_temp_dir(), 'pond_'.$pond->id.'_').'.zip';
        $zip = new \ZipArchive;

        if ($zip->open($tempZipPath, \ZipArchive::CREATE) !== true) {
            abort(500, __('Could not create zip file'));
        }

        foreach ($files as $file) {
            $fullPath = Storage::disk('local')->path($file->path);
            if (file_exists($fullPath)) {
                // For a folder download the archive should have the folder
                // itself as its root, not the whole path from the pond.
                $entry = $folder !== null
                    ? substr($file->archivePath(), strlen($folder))
                    : $file->archivePath();

                $zip->addFile($fullPath, $entry);
            }
        }

        $zip->close();

        $downloadName = $folder !== null
            ? basename(rtrim($folder, '/')).'.zip'
            : ($pond->name ?: 'pond_'.$pond->id).'.zip';

        return response()->download(
            $tempZipPath,
            $downloadName
        )->deleteFileAfterSend(true);
    }

    public function previewInfo(File $file)
    {
        $this->authorize('download', $file);

        return response()->json([
            'previewable' => $file->isPreviewable(),
            'preview_url' => $file->isPreviewable()
                ? route('files.preview', ['file' => $file->id])
                : null,
        ]);
    }

    public function preview(File $file)
    {
        $this->authorize('download', $file);

        if (! $file->isPreviewable()) {
            abort(403, __('File is not previewable'));
        }

        $fullPath = Storage::disk('local')->path($file->path);

        if (! file_exists($fullPath)) {
            abort(404, __('File not found'));
        }

        return response()->file(
            $fullPath,
            [
                'Content-Type' => $file->mime_type,
                'Content-Disposition' => 'inline; filename="'.$file->name.'.'.$file->extension.'"',
            ]
        );
    }

    public function destroy(File $file)
    {
        $this->authorize('delete', $file);

        ActivityLogger::log(
            Auth::id(),
            'file_deleted',
            'Deleted file "'.$file->name.'.'.$file->extension.'"',
            ['file_name' => $file->name.'.'.$file->extension, 'pond_id' => $file->pond_id]
        );

        $file->delete();

        return back()->with('success', __('File deleted successfully.'));
    }

    public function restore($id)
    {
        $file = File::withTrashed()->findOrFail($id);
        $this->authorize('restore', $file);
        $file->restore();

        return back()->with('success', __('File restored successfully.'));
    }
}
