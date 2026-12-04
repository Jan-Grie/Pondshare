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
 * Öffentlicher Zugriff auf einen Link — ohne Anmeldung.
 *
 * Ersetzt die öffentlichen Teile von ShareLinkController und
 * ExternalUploadLinkController. Was erlaubt ist, entscheidet der Link über
 * can_download / can_upload, nicht mehr die aufgerufene Route.
 *
 * Die alten Pfade /shares/{token} und /uploads/{token} zeigen beide hierher,
 * damit bereits verschickte Links weiter funktionieren.
 */
class PublicLinkController extends Controller
{
    // ------------------------------------------------------------------
    // Hilfsmittel
    // ------------------------------------------------------------------

    /**
     * Der Empfänger, zu dem der aufgerufene Token gehört — oder null beim
     * allgemeinen Link.
     *
     * Wird je Request einmal ermittelt und hier gehalten, damit nicht jede
     * Methode erneut suchen muss.
     */
    private ?LinkRecipient $recipient = null;

    /**
     * Token auflösen.
     *
     * Ein Token kann zweierlei sein: die Adresse des Links selbst, oder die
     * persönliche Adresse eines Empfängers. Beide zeigen auf denselben Link;
     * die persönliche trägt zusätzlich die Zuordnung.
     *
     * Gesperrte Empfänger laufen ins Leere — ihr Token wird behandelt, als
     * gäbe es ihn nicht.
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

    /**
     * Wer greift gerade zu? Leer beim allgemeinen Link.
     */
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
     * Kanonische Adresse eines Links. Download-fähige Links behalten den
     * /shares-Pfad, reine Upload-Links den /uploads-Pfad — damit bleiben
     * bestehende Adressen stabil.
     */
    private function routeFor(Link $link, string $token): string
    {
        // Bewusst mit dem aufgerufenen Token, nicht mit dem des Links —
        // sonst verlöre ein Empfänger nach dem Passwort seine Zuordnung.
        return $link->allowsDownload()
            ? route('shares.show', ['token' => $token])
            : route('uploads.show', ['token' => $token]);
    }

    // ------------------------------------------------------------------
    // Anzeige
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
            // Name des Absenders, Pond und Gültigkeit stehen schon auf der
            // Passwortseite: Wer einen Link bekommt, soll vor der Eingabe
            // sehen, von wem er kommt und worum es geht.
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

        // Persönlicher Link: Zugriff festhalten.
        if ($this->recipient !== null) {
            $this->recipient->recordOpen();
        }

        // Wer hochladen darf, soll sich zu erkennen geben — das ist die
        // Zuordnung, die später in File.uploaded_by landet.
        //
        // Auch bei einem persönlichen Link wird gefragt, nur mit
        // vorausgefülltem Namen. Grund: Ein weitergeleiteter Link würde sonst
        // Uploads der Kollegin dem ursprünglichen Empfänger zuschreiben —
        // falsch, und zwar unbemerkt. Ein Klick zum Bestätigen ist der
        // geringe Preis dafür.
        if ($link->allowsUpload() && $this->uploaderName($request, $link) === null) {
            return Inertia::render('public/upload/upload-uploader', [
                'token' => $token,
                'suggested' => $this->recipient?->name ?: $this->recipient?->email,
                'recipient' => $this->recipient?->email,
            ]);
        }

        $pond = $link->pond;

        // Reiner Upload-Link: unveränderte Ansicht.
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
                // Für die Zeile "Alle Dateien auf Viren geprüft".
                'all_scanned' => $files->every(fn ($file) => $file['scan_status'] === 'clean'),
            ],
            'files' => $files,
            // Neu: Der Link kann zusätzlich Uploads erlauben. Die Ansicht
            // blendet dann einen Upload-Bereich unter der Dateiliste ein.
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

        // Ein Fund kommt nicht heraus. Die Oberflaeche graut den Knopf aus,
        // aber die Adresse laesst sich auch ohne Knopf aufrufen — und genau
        // dafuer gibt es die Pruefung ueberhaupt.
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

        // Funde bleiben draussen — so wie beim ZIP im angemeldeten Bereich.
        $filesQuery = $pond->files()->where('scan_status', '!=', 'infected');
        $fileIds = $request->query('file_ids');

        if (! empty($fileIds) && is_array($fileIds)) {
            $validatedIds = array_values(array_filter(array_map('intval', $fileIds), fn ($id) => $id > 0));
            $filesQuery->whereIn('id', $validatedIds);
        }

        // Optional nur einen Ordner packen. Der Wert kommt vom Client und
        // wird deshalb bereinigt. Unterordner gehoeren dazu.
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
                // Beim Ordner-Download ist der Ordner die Wurzel des Archivs.
                $entry = $folder !== null
                    ? substr($file->archivePath(), strlen($folder))
                    : $file->archivePath();

                $zip->addFile($fullPath, $entry);
            }
        }

        $leer = $zip->numFiles === 0;

        $zip->close();

        // Ein Archiv ohne Eintraege schreibt ZipArchive gar nicht erst —
        // der Download lief danach gegen eine Datei, die es nicht gibt, und
        // endete mit 500. Das trifft jeden leeren Pond und jeden Ordner,
        // dessen Dateien inzwischen geloescht wurden.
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

        // max: rechnet bei Dateien in Kilobyte, nicht in Byte.
        $request->validate(
            [
                'file' => 'required',
                'file.*' => 'file|max:'.(int) ($maxBytes / 1024),
                // Ordnerpfade parallel zu den Dateien, gleiche Reihenfolge.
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
            // Speicherort bleibt flach, nur die Struktur wird mitgefuehrt.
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
     * Eine extern hochgeladene Datei wieder entfernen.
     *
     * Erlaubt nur dem, der sie in derselben Sitzung hochgeladen hat.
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
    // Intern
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
