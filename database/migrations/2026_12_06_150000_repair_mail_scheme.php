<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Moves stored mail schemes from tls/ssl to smtp/smtps.
 *
 * The choice in the interface offered "tls" and "ssl" — the names from
 * Laravel 10, where the key was called MAIL_ENCRYPTION. Since Laravel 11
 * `scheme` names the scheme of the connection, and Symfony Mailer knows
 * exactly two values for it. Anything else is answered on the first send
 * attempt with:
 *
 *   The "ssl" scheme is not supported; supported schemes for mailer
 *   "smtp" are: "smtp", "smtps".
 *
 * Whoever saved the setting already has the wrong value in the database.
 * Correcting only the choice would change nothing — the database beats the
 * default.
 *
 *   tls → smtp   (plain start, then STARTTLS, usually port 587)
 *   ssl → smtps  (encrypted from the first line, port 465)
 */
return new class extends Migration
{
    public function up(): void
    {
        $umzug = ['tls' => 'smtp', 'ssl' => 'smtps'];

        $gespeichert = DB::table('settings')
            ->where('key', 'mail_scheme')
            ->value('value');

        if ($gespeichert !== null && isset($umzug[$gespeichert])) {
            DB::table('settings')
                ->where('key', 'mail_scheme')
                ->update([
                    'value' => $umzug[$gespeichert],
                    'updated_at' => now(),
                ]);
        }
    }

    public function down(): void
    {
        // Deliberately empty: going back would mean storing a value the
        // mailer does not accept.
    }
};
