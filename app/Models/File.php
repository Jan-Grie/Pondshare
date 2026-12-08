<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class File extends Model
{
    use HasFactory, SoftDeletes;

    protected $table = 'files';

    protected $fillable = [
        'pond_id',
        'user_id',
        'uploaded_by',
        'name',
        'relative_path',
        'extension',
        'path',
        'mime_type',
        'size',
        'scan_status',
        'scanned_at',
        'quarantine_enabled',
        'quarantine_path',
    ];

    protected $casts = [
        'pond_id' => 'integer',
        'user_id' => 'integer',
        'size' => 'integer',
        'scanned_at' => 'datetime',
        'quarantine_enabled' => 'boolean',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
        'deleted_at' => 'datetime',
    ];

    public function pond()
    {
        return $this->belongsTo(Pond::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    // ------------------------------------------------------------------
    // Folder structure
    // ------------------------------------------------------------------

    /**
     * Sanitises a folder path delivered by the client.
     *
     * The value ends up as the entry name in the ZIP archive. An entry like
     * "../../.ssh/authorized_keys" would write outside the target folder
     * when unpacked, known as Zip Slip. Hence:
     *
     *   - backslashes to slashes (Windows clients)
     *   - null bytes and control characters out
     *   - ".." and "." discarded as segments
     *   - leading and doubled slashes removed
     *   - drive letters (C:) discarded
     *   - length limited
     *
     * Returns either null (the file sits directly in the pond) or a path
     * without a leading and with a trailing slash, e.g. "assets/logos/".
     */
    public static function sanitizeRelativePath(?string $raw): ?string
    {
        if ($raw === null) {
            return null;
        }

        // Remove control characters and null bytes, unify backslashes.
        $path = str_replace('\\', '/', $raw);
        $path = preg_replace('/[\x00-\x1F\x7F]/u', '', $path) ?? '';

        $segments = [];

        foreach (explode('/', $path) as $segment) {
            $segment = trim($segment);

            // Empty segments, "." and ".." fall away. ".." is explicitly
            // NOT read as "one level up" but discarded — an uploaded path
            // must never leave the pond.
            if ($segment === '' || $segment === '.' || $segment === '..') {
                continue;
            }

            // Drive letters from Windows clients ("C:")
            if (preg_match('/^[a-zA-Z]:$/', $segment)) {
                continue;
            }

            $segments[] = $segment;
        }

        if ($segments === []) {
            return null;
        }

        $clean = implode('/', $segments);

        // The column holds 1024; stay well below that.
        if (mb_strlen($clean) > 900) {
            return null;
        }

        return $clean.'/';
    }

    /** Path including the file name — the entry name in the ZIP archive. */
    public function archivePath(): string
    {
        return ($this->relative_path ?? '').$this->name.'.'.$this->extension;
    }

    /** Folder the file sits in; an empty string means the pond root. */
    public function folder(): string
    {
        return rtrim($this->relative_path ?? '', '/');
    }

    public function isTrashed(): bool
    {
        return $this->trashed();
    }

    public function moveToTrash(): bool
    {
        return $this->delete();
    }

    public function restoreFromTrash(): bool
    {
        return $this->restore();
    }

    public function sizeInKilobytes(): float
    {
        return round($this->size / 1024, 2);
    }

    public function isImage(): bool
    {
        return str_starts_with($this->mime_type, 'image/');
    }

    public function getHumanSizeAttribute(): string
    {
        $bytes = $this->size;

        if ($bytes >= 1024 * 1024 * 1024) {
            return number_format($bytes / (1024 * 1024 * 1024), 2, ',', '.').' GB';
        }
        if ($bytes >= 1024 * 1024) {
            return number_format($bytes / (1024 * 1024), 1, ',', '.').' MB';
        }
        if ($bytes >= 1024) {
            return number_format($bytes / 1024, 1, ',', '.').' KB';
        }

        return $bytes.' B';
    }

    protected static array $previewableMimeTypes = [
        'image/jpeg',
        'image/png',
        'image/gif',
        'image/webp',
        'application/pdf',
        'text/plain',
        'video/mp4',
        'video/webm',
        'video/ogg',
        'audio/mpeg',
    ];

    public function isPreviewable(): bool
    {
        if ($this->scan_status === 'infected') {
            return false;
        }

        return in_array($this->mime_type, self::$previewableMimeTypes, true);
    }

    public function scans()
    {
        return $this->hasMany(FileScan::class);
    }

    public function latestScan()
    {
        return $this->hasOne(FileScan::class)->latestOfMany();
    }
}
