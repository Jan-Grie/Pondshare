<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Clears out `virus_scan.enabled` and `virus_scan.action`.
 *
 * Both were seeded from the start and read by nobody: controllers, jobs
 * and interface all ask for `config('clamav.enabled')`. Finding them in
 * the database suggested they did something.
 *
 * Deleting them is safe precisely because nobody reads them. Virus
 * scanning is part of the managed settings catalogue as `clamav_*`
 * instead.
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
        // Deliberately empty: restoring rows that never had an effect
        // restores nothing.
    }
};
