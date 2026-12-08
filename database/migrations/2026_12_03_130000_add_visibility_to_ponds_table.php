<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Visibility of a pond.
 *
 * private — the owner and explicitly listed people only
 *           (pond_collaborators). This is the default and covers both
 *           "just for me" and "for certain people": the same mechanism,
 *           with zero or more members.
 *
 * team    — every user of this installation has access, with the
 *           permission stored in team_permission. One installation is one
 *           tenant; whoever has an account belongs to the team.
 *
 * string rather than enum: on Postgres an enum becomes a CHECK constraint
 * that is awkward to extend.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('ponds', function (Blueprint $table) {
            $table->string('visibility', 16)->default('private')->after('name');
            $table->string('team_permission', 16)->default('write')->after('visibility');
        });

        // Existing ponds stay private — nobody should gain access through
        // an update.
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
