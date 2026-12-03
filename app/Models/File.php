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
        'pond_id'             => 'integer',
        'user_id'             => 'integer',
        'size'                => 'integer',
        'scanned_at'          => 'datetime',
        'quarantine_enabled'  => 'boolean',
        'created_at'          => 'datetime',
        'updated_at'          => 'datetime',
        'deleted_at'          => 'datetime',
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
    // Ordnerstruktur
    // ------------------------------------------------------------------

    /**
     * Bereinigt einen vom Client gelieferten Ordnerpfad.
     *
     * Der Wert landet als Eintragsname im ZIP-Archiv. Ein Eintrag wie
     * "../../.ssh/authorized_keys" würde beim Entpacken ausserhalb des
     * Zielordners schreiben — bekannt als Zip Slip. Deshalb:
     *
     *   - Backslashes zu Schrägstrichen (Windows-Clients)
     *   - Nullbytes und Steuerzeichen raus
     *   - ".." und "." als Segmente verwerfen
     *   - führende und doppelte Schrägstriche entfernen
     *   - Laufwerksbuchstaben (C:) verwerfen
     *   - Länge begrenzen
     *
     * Rückgabe ist entweder null (Datei liegt direkt im Pond) oder ein
     * Pfad ohne führenden und mit abschliessendem Schrägstrich,
     * z. B. "assets/logos/".
     */
    public static function sanitizeRelativePath(?string $raw): ?string
    {
        if ($raw === null) {
            return null;
        }

        // Steuerzeichen und Nullbytes entfernen, Backslashes vereinheitlichen
        $path = str_replace('\\', '/', $raw);
        $path = preg_replace('/[\x00-\x1F\x7F]/u', '', $path) ?? '';

        $segments = [];

        foreach (explode('/', $path) as $segment) {
            $segment = trim($segment);

            // Leere Segmente, "." und ".." fallen weg. ".." wird bewusst
            // NICHT als "eine Ebene hoch" interpretiert, sondern verworfen —
            // ein hochgeladener Pfad darf den Pond nie verlassen.
            if ($segment === '' || $segment === '.' || $segment === '..') {
                continue;
            }

            // Laufwerksbuchstaben von Windows-Clients ("C:")
            if (preg_match('/^[a-zA-Z]:$/', $segment)) {
                continue;
            }

            $segments[] = $segment;
        }

        if ($segments === []) {
            return null;
        }

        $clean = implode('/', $segments);

        // Spaltenlänge ist 1024; grosszügig darunter bleiben.
        if (mb_strlen($clean) > 900) {
            return null;
        }

        return $clean . '/';
    }

    /**
     * Pfad samt Dateiname — der Eintragsname im ZIP-Archiv.
     */
    public function archivePath(): string
    {
        return ($this->relative_path ?? '') . $this->name . '.' . $this->extension;
    }

    /**
     * Ordner, in dem die Datei liegt. Leerstring heisst: direkt im Pond.
     */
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
            return number_format($bytes / (1024 * 1024 * 1024), 2, ',', '.') . ' GB';
        }
        if ($bytes >= 1024 * 1024) {
            return number_format($bytes / (1024 * 1024), 1, ',', '.') . ' MB';
        }
        if ($bytes >= 1024) {
            return number_format($bytes / 1024, 1, ',', '.') . ' KB';
        }

        return $bytes . ' B';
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
