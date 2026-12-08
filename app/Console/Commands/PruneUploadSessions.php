<?php

namespace App\Console\Commands;

use App\Models\UploadSession;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

/**
 * Clears abandoned transfers.
 *
 * Chunked uploads leave part files under storage/app/chunks. If a transfer
 * is never completed — browser closed, network gone, somebody changed
 * their mind — the part file would stay there forever and take up space
 * that is attributed to nobody.
 *
 * Two steps: remove expired sessions including their file, then part files
 * without a session.
 */
class PruneUploadSessions extends Command
{
    protected $signature = 'uploads:prune
                            {--dry-run : Nur anzeigen, nichts löschen}';

    protected $description = 'Entfernt abgelaufene Upload-Sitzungen und verwaiste Teildateien';

    public function handle(): int
    {
        $dryRun = (bool) $this->option('dry-run');

        $removedSessions = $this->pruneExpiredSessions($dryRun);
        $removedOrphans = $this->pruneOrphanedParts($dryRun);

        $this->info(sprintf(
            '%s%d abgelaufene Sitzung(en), %d verwaiste Teildatei(en).',
            $dryRun ? '[Probelauf] ' : '',
            $removedSessions,
            $removedOrphans,
        ));

        return self::SUCCESS;
    }

    private function pruneExpiredSessions(bool $dryRun): int
    {
        $count = 0;

        UploadSession::query()
            ->where('status', UploadSession::STATUS_PENDING)
            ->where('expires_at', '<', now())
            ->chunkById(100, function ($sessions) use (&$count, $dryRun) {
                foreach ($sessions as $session) {
                    $this->line("  abgelaufen: {$session->filename} ({$session->received_bytes} B)");

                    if (! $dryRun) {
                        $session->discard();
                    }

                    $count++;
                }
            });

        return $count;
    }

    /**
     * Part files without a session.
     *
     * They appear when a session record was removed without its file,
     * for instance because the pond was deleted in a cascade.
     */
    private function pruneOrphanedParts(bool $dryRun): int
    {
        $disk = Storage::disk('local');

        if (! $disk->exists('chunks')) {
            return 0;
        }

        $knownTokens = UploadSession::query()
            ->where('status', UploadSession::STATUS_PENDING)
            ->pluck('token')
            ->flip();

        $count = 0;

        foreach ($disk->files('chunks') as $path) {
            $token = pathinfo($path, PATHINFO_FILENAME);

            if ($knownTokens->has($token)) {
                continue;
            }

            $this->line("  verwaist: {$path}");

            if (! $dryRun) {
                $disk->delete($path);
            }

            $count++;
        }

        return $count;
    }
}
