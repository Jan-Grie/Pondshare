<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Trigram indexes for the search in SearchController.
 *
 * The search works with LIKE/ILIKE '%term%'. A leading percent sign
 * prevents the use of an ordinary B-tree index, so every search would be a
 * full table scan.
 *
 * pg_trgm splits text columns into trigrams and makes them searchable
 * through a GIN index. gin_trgm_ops works with LIKE as well as ILIKE.
 *
 * PostgreSQL only. Nothing happens on other drivers so local SQLite runs
 * and the test suite keep working.
 */
return new class extends Migration
{
    /**
     * Columns SearchController searches against.
     *
     * @var array<string, string[]>
     */
    private array $targets = [
        'ponds' => ['name'],
        'files' => ['name'],
        'share_links' => ['name'],
        'external_upload_links' => ['name'],
        'users' => ['name', 'email'],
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
                DB::statement('DROP INDEX IF EXISTS '.$this->indexName($table, $column));
            }
        }

        // pg_trgm stays: the extension can be used by other objects and is
        // harmless on its own.
    }
};
