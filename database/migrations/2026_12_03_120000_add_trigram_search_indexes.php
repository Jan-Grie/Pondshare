<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Trigram-Indizes für die Volltextsuche in SearchController.
 *
 * Die Suche arbeitet mit LIKE/ILIKE '%begriff%'. Ein führendes Prozentzeichen
 * verhindert die Nutzung eines gewöhnlichen B-Tree-Index — jede Suche wäre
 * sonst ein vollständiger Tabellenscan.
 *
 * pg_trgm zerlegt Textspalten in Trigramme und macht sie über einen
 * GIN-Index durchsuchbar. gin_trgm_ops greift sowohl bei LIKE als auch
 * bei ILIKE.
 *
 * Nur für PostgreSQL. Auf anderen Treibern passiert nichts, damit lokale
 * SQLite-Läufe und die Testsuite weiter funktionieren.
 */
return new class extends Migration
{
    /**
     * Spalten, gegen die SearchController sucht.
     *
     * @var array<string, string[]>
     */
    private array $targets = [
        'ponds'                  => ['name'],
        'files'                  => ['name'],
        'share_links'            => ['name'],
        'external_upload_links'  => ['name'],
        'users'                  => ['name', 'email'],
    ];

    private function isPostgres(): bool
    {
        return DB::connection()->getDriverName() === 'pgsql';
    }

    private function indexName(string $table, string $column): string
    {
        return "{$table}_{$column}_trgm_idx";
    }

    public function up(): void
    {
        if (! $this->isPostgres()) {
            return;
        }

        DB::statement('CREATE EXTENSION IF NOT EXISTS pg_trgm');

        foreach ($this->targets as $table => $columns) {
            if (! Schema::hasTable($table)) {
                continue;
            }

            foreach ($columns as $column) {
                if (! Schema::hasColumn($table, $column)) {
                    continue;
                }

                $index = $this->indexName($table, $column);

                DB::statement(
                    "CREATE INDEX IF NOT EXISTS {$index} ON {$table} USING gin ({$column} gin_trgm_ops)"
                );
            }
        }
    }

    public function down(): void
    {
        if (! $this->isPostgres()) {
            return;
        }

        foreach ($this->targets as $table => $columns) {
            foreach ($columns as $column) {
                DB::statement('DROP INDEX IF EXISTS ' . $this->indexName($table, $column));
            }
        }

        // pg_trgm bleibt bestehen — die Extension kann von anderen Objekten
        // genutzt werden und ist für sich harmlos.
    }
};
