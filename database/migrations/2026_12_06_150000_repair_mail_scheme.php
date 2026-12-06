<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Gespeicherte Mail-Schemata von tls/ssl auf smtp/smtps umstellen.
 *
 * Die Auswahl in der Oberfläche bot "tls" und "ssl" an — die Namen aus
 * Laravel 10, wo der Schlüssel MAIL_ENCRYPTION hiess. Seit Laravel 11
 * nennt `scheme` das Schema der Verbindung, und Symfony Mailer kennt
 * dafür genau zwei Werte. Alles andere quittiert es beim ersten
 * Sendeversuch mit:
 *
 *   The "ssl" scheme is not supported; supported schemes for mailer
 *   "smtp" are: "smtp", "smtps".
 *
 * Wer die Einstellung schon gespeichert hat, trägt den falschen Wert in
 * der Datenbank. Ihn nur in der Auswahl zu korrigieren, würde nichts
 * ändern — die Datenbank schlägt die Vorgabe.
 *
 *   tls → smtp   (Klartext-Start, dann STARTTLS, üblich auf Port 587)
 *   ssl → smtps  (von der ersten Zeile an verschlüsselt, Port 465)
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
        // Absichtlich leer: Zurück hiesse, einen Wert einzutragen, den
        // der Mailversand nicht annimmt.
    }
};
