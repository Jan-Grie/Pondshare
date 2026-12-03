<?php

namespace App\Jobs;

use App\Models\File;
use App\Models\FileScan;
use App\Services\ClamAVService;
use App\Events\FileScanFinished;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

class ScanFileWithClamAV implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;
    public int $backoff = 30;

    public function __construct(
        public int $fileId,
        public int $scanId
    ) {}

    public function handle(ClamAVService $clamav): void
    {
        $scan = FileScan::findOrFail($this->scanId);
        $file = File::findOrFail($this->fileId);

        // Kein Scanner eingerichtet.
        //
        // Der Abbruch gehört hierher und nicht an die vier Stellen, die den
        // Auftrag abschicken: Wird der Scanner später nachgerüstet, holt
        // `clamav:rescan-failed` die übersprungenen Dateien nach.
        //
        // Ohne diese Abfrage bekäme jede Datei "failed" — die Voreinstellung
        // liefert keinen ClamAV mit, der Verbindungsversuch scheitert, und
        // die Oberfläche meldete für jeden Upload einen Fehlschlag.
        if (! config('clamav.enabled')) {
            $scan->update([
                'status'  => 'skipped',
                'message' => 'Virenprüfung ist nicht eingerichtet.',
            ]);

            $file->update([
                'scan_status' => 'skipped',
                'scanned_at'  => now(),
            ]);

            event(new FileScanFinished($file, $scan));

            return;
        }

        try {
            Log::info('ClamAV scan started', [
                'file_id' => $file->id,
                'scan_id' => $scan->id,
            ]);

            $path = Storage::disk('local')->path($file->path);

            $result = $clamav->scan($path);

            $scan->update([
                'status'  => $result['status'],
                'message' => $result['virus'] ?? 'OK',
            ]);

            $file->update([
                'scan_status' => $result['status'],
                'scanned_at'  => now(),
            ]);


        } catch (\Throwable $e) {
            Log::error('ClamAV scan failed', [
                'file_id' => $file->id,
                'error'   => $e->getMessage(),
            ]);

            $scan->update([
                'status'  => 'failed',
                'message' => $e->getMessage(),
            ]);

            $file->update([
                'scan_status' => 'failed',
                'scanned_at'  => now(),
            ]);
        }

        event(new FileScanFinished($file, $scan));
    }
}
