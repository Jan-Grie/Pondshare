<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * An upload session holds the state between the single chunks.
 *
 * Files are no longer transferred in one request but in chunks. If the
 * connection breaks, the client asks how many bytes arrived and continues
 * there instead of starting over.
 *
 * A welcome side effect: because every request only carries a few
 * megabytes, upload_max_filesize, post_max_size and the body limits of the
 * web server and reverse proxy no longer matter for the total size.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('upload_sessions', function (Blueprint $table) {
            $table->id();

            // Identifier used by the client. Unpredictable, so nobody can
            // write into somebody else's session.
            $table->string('token', 64)->unique();

            $table->foreignId('pond_id')->constrained()->cascadeOnDelete();

            // Internal upload: user_id set. External upload through a link:
            // link_id set. Exactly one of the two.
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('link_id')->nullable()->constrained('links')->cascadeOnDelete();
            $table->string('uploaded_by')->nullable();

            $table->string('filename');
            $table->string('relative_path', 1024)->nullable();
            $table->string('mime_type')->nullable();

            // Total size announced by the client. On completion it is
            // checked against the actual size of the assembled file —
            // otherwise the quota could be bypassed with a wrong figure.
            $table->unsignedBigInteger('expected_size');
            $table->unsignedBigInteger('received_bytes')->default(0);

            $table->string('status', 16)->default('pending');

            // Basis for clearing orphaned part files.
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
