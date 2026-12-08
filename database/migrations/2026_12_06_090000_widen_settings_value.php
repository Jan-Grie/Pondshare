<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * `settings.value` was a varchar(255).
 *
 * That was enough while it held "1", "30" or a name. As soon as a secret
 * is stored encrypted it is not: Laravel wraps the clear text with an
 * initialisation vector, a MAC and JSON and encodes the whole thing as
 * base64 — a 35 character password turns into about 280. Postgres would
 * have rejected that, and MySQL would have truncated it silently, which is
 * worse: the value could no longer be decrypted and nobody would know why.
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
