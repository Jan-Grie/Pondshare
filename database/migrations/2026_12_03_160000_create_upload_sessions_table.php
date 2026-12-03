<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Eine Upload-Sitzung hält den Zustand zwischen den einzelnen Stücken.
 *
 * Dateien werden nicht mehr in einem Request übertragen, sondern in Stücken.
 * Reisst die Verbindung ab, fragt der Client, wie viele Bytes angekommen
 * sind, und setzt dort fort — statt von vorne zu beginnen.
 *
 * Angenehmer Nebeneffekt: Weil jede Anfrage nur noch wenige Megabyte trägt,
 * spielen upload_max_filesize, post_max_size und die Body-Limits von Apache
 * und Reverse Proxy für die Gesamtgrösse keine Rolle mehr.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('upload_sessions', function (Blueprint $table) {
            $table->id();

            // Vom Client genutzte Kennung. Unvorhersagbar, damit niemand in
            // eine fremde Sitzung schreiben kann.
            $table->string('token', 64)->unique();

            $table->foreignId('pond_id')->constrained()->cascadeOnDelete();

            // Interner Upload: user_id gesetzt. Externer Upload über einen
            // Link: link_id gesetzt. Genau eines von beiden.
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('link_id')->nullable()->constrained('links')->cascadeOnDelete();
            $table->string('uploaded_by')->nullable();

            $table->string('filename');
            $table->string('relative_path', 1024)->nullable();
            $table->string('mime_type')->nullable();

            // Vom Client behauptete Gesamtgrösse. Beim Abschluss wird gegen
            // die tatsächliche Grösse der zusammengesetzten Datei geprüft —
            // sonst liesse sich die Quota durch eine falsche Angabe umgehen.
            $table->unsignedBigInteger('expected_size');
            $table->unsignedBigInteger('received_bytes')->default(0);

            $table->string('status', 16)->default('pending');

            // Grundlage für das Aufräumen verwaister Teildateien.
            $table->timestamp('expires_at')->index();

            $table->timestamps();

            $table->index(['pond_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('upload_sessions');
    }
};
