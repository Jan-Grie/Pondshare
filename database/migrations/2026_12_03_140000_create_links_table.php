<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Führt share_links und external_upload_links zu einer Tabelle zusammen.
 *
 * Beide Tabellen waren bis auf ein Feld identisch (download_count gegen
 * upload_count) — dieselbe Entität, zweimal gebaut. Der eigentliche Gewinn
 * ist nicht das Aufräumen, sondern eine Kombination, die vorher unmöglich
 * war: ein Link, der Download UND Upload erlaubt.
 *
 * WICHTIG: Tokens werden unverändert übernommen. Bereits verschickte Links
 * müssen weiter funktionieren — die öffentlichen Routen /shares/{token} und
 * /uploads/{token} bleiben deshalb beide bestehen.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('links', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pond_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('token')->unique();

            $table->boolean('password_enabled')->default(false);
            $table->string('password_hash')->nullable();
            $table->timestamp('expires_at')->nullable();

            // Was der Link darf. Mindestens eines muss gesetzt sein —
            // durchgesetzt in der Request-Validierung, nicht als DB-Constraint,
            // damit sich die Regel später ohne Migration ändern lässt.
            $table->boolean('can_download')->default(true);
            $table->boolean('can_upload')->default(false);

            $table->integer('download_count')->default(0);
            $table->integer('upload_count')->default(0);

            $table->timestamps();

            $table->index('pond_id');
            $table->index('expires_at');
        });

        $this->migrateExistingLinks();

        // Trigram-Index für SearchController, analog zu den alten Tabellen.
        if (DB::connection()->getDriverName() === 'pgsql') {
            DB::statement('CREATE EXTENSION IF NOT EXISTS pg_trgm');
            DB::statement(
                'CREATE INDEX IF NOT EXISTS links_name_trgm_idx ON links USING gin (name gin_trgm_ops)'
            );
        }

        Schema::dropIfExists('share_links');
        Schema::dropIfExists('external_upload_links');
    }

    /**
     * Übernimmt alle Zeilen aus beiden Alt-Tabellen.
     */
    private function migrateExistingLinks(): void
    {
        $this->copyTable('share_links', canDownload: true, canUpload: false, counter: 'download_count');
        $this->copyTable('external_upload_links', canDownload: false, canUpload: true, counter: 'upload_count');
    }

    private function copyTable(string $from, bool $canDownload, bool $canUpload, string $counter): void
    {
        if (! Schema::hasTable($from)) {
            return;
        }

        DB::table($from)->orderBy('id')->chunk(200, function ($rows) use ($canDownload, $canUpload, $counter, $from) {
            $payload = [];

            foreach ($rows as $row) {
                // Token-Kollision zwischen beiden Alt-Tabellen ist bei
                // Zufalls-Tokens praktisch ausgeschlossen, würde hier aber
                // am Unique-Index scheitern. Lieber laut abbrechen als
                // stillschweigend einen Link verlieren.
                if (DB::table('links')->where('token', $row->token)->exists()) {
                    throw new RuntimeException(
                        "Token-Kollision beim Zusammenführen: '{$row->token}' aus {$from} existiert bereits. "
                        . "Bitte den betroffenen Link manuell auflösen und die Migration erneut starten."
                    );
                }

                $payload[] = [
                    'pond_id'          => $row->pond_id,
                    'name'             => $row->name,
                    'token'            => $row->token,
                    'password_enabled' => $row->password_enabled,
                    'password_hash'    => $row->password_hash,
                    'expires_at'       => $row->expires_at,
                    'can_download'     => $canDownload,
                    'can_upload'       => $canUpload,
                    'download_count'   => $counter === 'download_count' ? ($row->download_count ?? 0) : 0,
                    'upload_count'     => $counter === 'upload_count' ? ($row->upload_count ?? 0) : 0,
                    'created_at'       => $row->created_at,
                    'updated_at'       => $row->updated_at,
                ];
            }

            if ($payload !== []) {
                DB::table('links')->insert($payload);
            }
        });
    }

    public function down(): void
    {
        Schema::create('share_links', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pond_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('token')->unique();
            $table->boolean('password_enabled')->default(false);
            $table->string('password_hash')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->integer('download_count')->default(0);
            $table->timestamps();
        });

        Schema::create('external_upload_links', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pond_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('token')->unique();
            $table->boolean('password_enabled')->default(false);
            $table->string('password_hash')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->integer('upload_count')->default(0);
            $table->timestamps();
        });

        // Links mit beiden Fähigkeiten lassen sich nicht verlustfrei
        // zurückspalten — sie landen in beiden Tabellen, mit demselben Token.
        // Da der Token in beiden Tabellen unique ist, ist das zulässig.
        foreach (DB::table('links')->orderBy('id')->cursor() as $link) {
            $base = [
                'pond_id'          => $link->pond_id,
                'name'             => $link->name,
                'token'            => $link->token,
                'password_enabled' => $link->password_enabled,
                'password_hash'    => $link->password_hash,
                'expires_at'       => $link->expires_at,
                'created_at'       => $link->created_at,
                'updated_at'       => $link->updated_at,
            ];

            if ($link->can_download) {
                DB::table('share_links')->insert($base + ['download_count' => $link->download_count]);
            }

            if ($link->can_upload) {
                DB::table('external_upload_links')->insert($base + ['upload_count' => $link->upload_count]);
            }
        }

        Schema::dropIfExists('links');
    }
};
