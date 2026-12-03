<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * `quota_bytes` darf jetzt NULL sein — das bedeutet unbegrenzt.
 *
 * Vorher war die Spalte `unsignedBigInteger` mit Default 0, und die Prüfung
 * lautete `$used + $new > $quota`. Bei 0 war damit **jeder** Upload
 * abgelehnt. „Kein Limit" liess sich gar nicht ausdrücken, weil der Wert 0
 * bereits „gar nichts erlaubt" bedeutete.
 *
 * Bestandsnutzer behalten ihren Wert — ausser denen mit 0, denn die konnten
 * ohnehin nichts hochladen und waren sicher nicht so gemeint.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->unsignedBigInteger('quota_bytes')->nullable()->default(null)->change();
        });

        // 0 war faktisch eine Sperre. Als „unbegrenzt" lesen wäre eine
        // stillschweigende Rechteausweitung — deshalb auf den konfigurierten
        // Standard setzen, nicht auf NULL.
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
