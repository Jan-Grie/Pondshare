<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * `settings.value` war ein varchar(255).
 *
 * Das genügte, solange dort "1", "30" oder ein Name stand. Sobald ein
 * Geheimnis verschlüsselt abgelegt wird, reicht es nicht mehr: Laravel
 * verpackt den Klartext mit Initialisierungsvektor, MAC und JSON und
 * kodiert das Ganze nach base64 — aus einem 35 Zeichen langen Passwort
 * werden rund 280. Das hätte Postgres abgewiesen und MySQL stillschweigend
 * abgeschnitten, was schlimmer ist: Der Wert liesse sich danach nicht mehr
 * entschlüsseln, und niemand wüsste, warum.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->text('value')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->string('value')->nullable()->change();
        });
    }
};
