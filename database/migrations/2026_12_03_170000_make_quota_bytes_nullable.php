<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * `quota_bytes` may be NULL now, which means unlimited.
 *
 * The column used to be an `unsignedBigInteger` with default 0, and the
 * check read `$used + $new > $quota`. With 0 that rejected **every**
 * upload, and "no limit" could not be expressed at all because 0 already
 * meant "nothing allowed".
 *
 * Existing users keep their value, except those with 0 — they could not
 * upload anything and were surely not meant that way.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->unsignedBigInteger('quota_bytes')->nullable()->default(null)->change();
        });

        // 0 was effectively a block. Reading it as "unlimited" would widen
        // permissions quietly, so it is set to the configured default
        // rather than to NULL.
        $default = config('pondshare.default_user_quota_bytes');

        DB::table('users')->where('quota_bytes', 0)->update(['quota_bytes' => $default]);
    }

    public function down(): void
    {
        DB::table('users')->whereNull('quota_bytes')->update(['quota_bytes' => 0]);

        Schema::table('users', function (Blueprint $table) {
            $table->unsignedBigInteger('quota_bytes')->default(0)->nullable(false)->change();
        });
    }
};
