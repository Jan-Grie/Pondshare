<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * A fourth state for files: "not scanned".
 *
 * The column only knew pending, clean, infected and failed. Running
 * without a virus scanner — the normal case in Docker, because ClamAV
 * alone takes about a gigabyte of memory — put "failed" on every uploaded
 * file, which reads like a defect although no scanner is set up.
 *
 * "skipped" separates the two cases: the scan failed, or it was never
 * intended.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        // Postgres assigns this name when a CHECK is created without one:
        // <table>_<column>_check.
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

        // Existing rows would violate the narrower condition and make the
        // rollback fail.
        DB::table('files')->where('scan_status', 'skipped')->update(['scan_status' => 'pending']);

        DB::statement('ALTER TABLE files DROP CONSTRAINT IF EXISTS files_scan_status_check');
        DB::statement("
            ALTER TABLE files ADD CONSTRAINT files_scan_status_check
            CHECK (scan_status IN ('pending','clean','infected','failed'))
        ");
    }
};
