<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Recipients of a link, each with an address of their own.
 *
 * With recipients listed on a link, everybody gets their own token and
 * therefore their own URL. That gives attribution without a form — whoever
 * uses the token is known — and allows single accesses to be revoked
 * without breaking the others.
 *
 * The general link stays valid alongside them, which is useful when the
 * same files should also go into a chat. It carries no attribution.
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

            // Unpredictable address of its own for this recipient.
            $table->string('token', 64)->unique();

            // When the invitation went out. Null means: not sent yet.
            $table->timestamp('sent_at')->nullable();

            // When it was last opened — the visibility this is about.
            $table->timestamp('last_opened_at')->nullable();
            $table->unsignedInteger('open_count')->default(0);

            // Revoked: this token stops working, the others keep working.
            $table->timestamp('revoked_at')->nullable();

            $table->timestamps();

            // The same address should appear only once per link.
            $table->unique(['link_id', 'email']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('link_recipients');
    }
};
