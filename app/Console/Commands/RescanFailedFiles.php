<?php

namespace App\Console\Commands;

use App\Jobs\ScanFileWithClamAV;
use App\Models\File;
use App\Models\FileScan;
use Illuminate\Console\Command;

class RescanFailedFiles extends Command
{
    protected $signature = 'clamav:rescan-failed';

    protected $description = 'Retry failed ClamAV scans';

    public function handle(): int
    {
        if (! config('clamav.enabled')) {
            $this->info('Virenprüfung ist nicht eingerichtet — nichts zu tun.');

            return self::SUCCESS;
        }

        File::query()
            // "skipped" stands for files uploaded while no scanner was set
            // up. Once one is added, this run catches up on them —
            // otherwise everything from before would stay unscanned.
            ->whereIn('scan_status', ['failed', 'skipped'])
            ->withCount([
                'scans as failed_scans' => fn ($q) => $q->where('status', 'failed'),
            ])
            ->having('failed_scans', '<', 5)
            ->each(function (File $file) {

                if ($file->scans()->where('status', 'pending')->exists()) {
                    return;
                }

                $scan = FileScan::create([
                    'file_id' => $file->id,
                    'status' => 'pending',
                ]);

                ScanFileWithClamAV::dispatch(
                    $file->id,
                    $scan->id
                );
            });

        return self::SUCCESS;
    }
}
