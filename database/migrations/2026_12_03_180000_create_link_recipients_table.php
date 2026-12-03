<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Empfänger eines Links, jeder mit eigener Adresse.
 *
 * Trägt man an einem Link Empfänger ein, bekommt jeder seinen eigenen Token
 * und damit eine eigene URL. Das liefert Zuordnung ohne Formular — wer den
 * Token benutzt, ist bekannt — und erlaubt, einzelne Zugänge zu sperren,
 * ohne die anderen zu brechen.
 *
 * Der allgemeine Link bleibt daneben gültig (bewusste Entscheidung): Er ist
 * nützlich, wenn dieselben Dateien zusätzlich in einen Chat sollen. Er trägt
 * dann allerdings keine Zuordnung.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('link_recipients', function (Blueprint $table) {
            $table->id();

            $table->foreignId('link_id')->constrained()->cascadeOnDelete();

            $table->string('email');
            $table->string('name')->nullable();

            // Eigene, unvorhersagbare Adresse für diesen Empfänger.
            $table->string('token', 64)->unique();

            // Wann die Einladung rausging. Null heisst: noch nicht versendet.
            $table->timestamp('sent_at')->nullable();

            // Wann zuletzt geöffnet — die Sichtbarkeit, um die es geht.
            $table->timestamp('last_opened_at')->nullable();
            $table->unsignedInteger('open_count')->default(0);

            // Gesperrt: Der Token funktioniert nicht mehr, die anderen schon.
            $table->timestamp('revoked_at')->nullable();

            $table->timestamps();

            // Dieselbe Adresse soll an einem Link nur einmal stehen.
            $table->unique(['link_id', 'email']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('link_recipients');
    }
};
