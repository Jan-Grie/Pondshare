<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Sichtbarkeit eines Ponds.
 *
 * private — nur der Eigentümer und ausdrücklich eingetragene Personen
 *           (pond_collaborators). Das ist der Standard und deckt sowohl
 *           "nur für mich" als auch "für bestimmte Personen" ab: beides ist
 *           derselbe Mechanismus, nur mit null oder mehr Mitgliedern.
 *
 * team    — jeder Nutzer dieser Installation hat Zugriff, mit dem in
 *           team_permission hinterlegten Recht. Eine Installation ist ein
 *           Tenant; wer ein Konto hat, gehört zum Team.
 *
 * Bewusst string statt enum: auf Postgres wird enum zu einem
 * CHECK-Constraint, der sich nur umständlich erweitern lässt.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('ponds', function (Blueprint $table) {
            $table->string('visibility', 16)->default('private')->after('name');
            $table->string('team_permission', 16)->default('write')->after('visibility');
        });

        // Bestandsponds bleiben privat — niemand soll durch das Update
        // ungewollt Zugriff auf etwas bekommen.
        Schema::table('ponds', function (Blueprint $table) {
            $table->index('visibility');
        });
    }

    public function down(): void
    {
        Schema::table('ponds', function (Blueprint $table) {
            $table->dropIndex(['visibility']);
            $table->dropColumn(['visibility', 'team_permission']);
        });
    }
};
