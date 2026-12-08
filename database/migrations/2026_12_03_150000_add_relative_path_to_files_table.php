<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Logical folder path of a file.
 *
 * This is NOT the storage location. That stays flat under
 * ponds/{id}/{hash}, which keeps file system peculiarities (path lengths,
 * special characters, case sensitivity) out of the picture.
 *
 * relative_path only records the structure the uploader had:
 * "assets/logos/" for a file that sat in that subfolder. Empty or null
 * means it sits directly in the pond.
 *
 * Used for grouping in the interface and as the entry name in a ZIP
 * download. The value comes from the client and is sanitised on the server
 * (see File::sanitizeRelativePath).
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
