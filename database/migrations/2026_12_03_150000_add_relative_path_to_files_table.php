<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Logischer Ordnerpfad einer Datei.
 *
 * Wichtig: Dies ist NICHT der Speicherort. Der bleibt flach unter
 * ponds/{id}/{hash} — damit bleiben Dateisystem-Eigenheiten (Pfadlängen,
 * Sonderzeichen, Gross-/Kleinschreibung) aus dem Spiel.
 *
 * relative_path hält nur die Struktur fest, die der Hochladende hatte:
 * "assets/logos/" für eine Datei, die in diesem Unterordner lag. Leer oder
 * null heisst: liegt direkt im Pond.
 *
 * Verwendet für die Gruppierung in der Oberfläche und als Eintragsname beim
 * ZIP-Download. Der Wert kommt vom Client und wird deshalb serverseitig
 * bereinigt (siehe File::sanitizeRelativePath).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('files', function (Blueprint $table) {
            $table->string('relative_path', 1024)->nullable()->after('name');
            $table->index('relative_path');
        });
    }

    public function down(): void
    {
        Schema::table('files', function (Blueprint $table) {
            $table->dropIndex(['relative_path']);
            $table->dropColumn('relative_path');
        });
    }
};
