<?php

namespace App\Console\Commands;

use App\Models\UploadSession;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

/**
 * Räumt abgebrochene Übertragungen auf.
 *
 * Stückweise Uploads hinterlassen Teildateien unter storage/app/chunks.
 * Wird eine Übertragung nicht abgeschlossen — Browser zu, Netz weg, Nutzer
 * hat es sich anders überlegt —, bleibt die Teildatei sonst für immer
 * liegen und belegt Platz, der niemandem zugerechnet wird.
 *
 * Zwei Schritte: abgelaufene Sitzungen samt Datei entfernen, und danach
 * Teildateien ohne zugehörige Sitzung.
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
        $removedOrphans  = $this->pruneOrphanedParts($dryRun);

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
     * Teildateien ohne Sitzung.
     *
     * Entstehen, wenn ein Sitzungseintrag entfernt wurde, ohne dass die
     * Datei mitgelöscht wurde — etwa weil der Pond kaskadiert gelöscht
     * wurde.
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
