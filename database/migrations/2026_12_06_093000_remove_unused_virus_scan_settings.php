<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * `virus_scan.enabled` und `virus_scan.action` aufräumen.
 *
 * Beide wurden seit jeher gesät und von niemandem gelesen: Controller,
 * Jobs und Oberfläche fragen durchgehend `config('clamav.enabled')`. Wer
 * sie in der Datenbank fand, musste annehmen, dass sie etwas bewirken —
 * und hätte daran gedreht, ohne dass sich etwas ändert.
 *
 * Löschen ist hier gefahrlos, gerade weil sie niemand liest. Die
 * Virenprüfung ist stattdessen unter `clamav_*` in das Verzeichnis der
 * verwalteten Einstellungen aufgenommen.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('settings')
            ->whereIn('key', ['virus_scan.enabled', 'virus_scan.action'])
            ->delete();
    }

    public function down(): void
    {
        // Absichtlich leer: Zeilen wiederherzustellen, die nie gewirkt
        // haben, stellt nichts her.
    }
};
