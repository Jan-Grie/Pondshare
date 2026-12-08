<?php

namespace App\Jobs;

use App\Events\FileScanFinished;
use App\Models\File;
use App\Models\FileScan;
use App\Services\ClamAVService;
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

        // No scanner set up.
        //
        // Stopping belongs here and not in the four places that dispatch
        // the job: if a scanner is added later,
        // `clamav:rescan-failed` catches up on the skipped files.
        //
        // Without this check every file would end up as "failed" — the
        // default ships no ClamAV, so the connection attempt fails and the
        // interface would report an error for every upload.
        if (! config('clamav.enabled')) {
            $scan->update([
                'status' => 'skipped',
                'message' => 'Virenprüfung ist nicht eingerichtet.',
            ]);

            $file->update([
                'scan_status' => 'skipped',
                'scanned_at' => now(),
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
                'status' => $result['status'],
                'message' => $result['virus'] ?? 'OK',
            ]);

            $file->update([
                'scan_status' => $result['status'],
                'scanned_at' => now(),
            ]);

        } catch (\Throwable $e) {
            Log::error('ClamAV scan failed', [
                'file_id' => $file->id,
                'error' => $e->getMessage(),
            ]);

            $scan->update([
                'status' => 'failed',
                'message' => $e->getMessage(),
            ]);

            $file->update([
                'scan_status' => 'failed',
                'scanned_at' => now(),
            ]);
        }

        event(new FileScanFinished($file, $scan));
    }
}
