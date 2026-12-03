<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Ein vierter Zustand für Dateien: "nicht geprüft".
 *
 * Bisher kannte die Spalte nur pending, clean, infected und failed. Wer ohne
 * Virenscanner betreibt — in Docker der Regelfall, weil ClamAV allein rund ein
 * Gigabyte Arbeitsspeicher belegt —, bekam für jede hochgeladene Datei
 * "failed" eingetragen. In der Oberfläche liest sich das wie ein Defekt,
 * obwohl schlicht kein Scanner eingerichtet ist.
 *
 * "skipped" trennt die beiden Fälle: Der Scan ist ausgefallen, oder er war
 * nie vorgesehen.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        // Der Name wird von Postgres vergeben, wenn ein CHECK ohne eigenen
        // Namen angelegt wird: <tabelle>_<spalte>_check.
        DB::statement('ALTER TABLE files DROP CONSTRAINT IF EXISTS files_scan_status_check');
        DB::statement("
            ALTER TABLE files ADD CONSTRAINT files_scan_status_check
            CHECK (scan_status IN ('pending','clean','infected','failed','skipped'))
        ");
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        // Bestehende Zeilen würden die engere Bedingung verletzen und das
        // Zurückrollen scheitern lassen.
        DB::table('files')->where('scan_status', 'skipped')->update(['scan_status' => 'pending']);

        DB::statement('ALTER TABLE files DROP CONSTRAINT IF EXISTS files_scan_status_check');
        DB::statement("
            ALTER TABLE files ADD CONSTRAINT files_scan_status_check
            CHECK (scan_status IN ('pending','clean','infected','failed'))
        ");
    }
};
