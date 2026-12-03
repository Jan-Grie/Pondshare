<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Eine laufende, stückweise Übertragung.
 *
 * Die Stücke werden fortlaufend an eine Teildatei angehängt. Der Client
 * meldet bei jedem Stück, an welchem Offset es ansetzt; weicht der vom
 * Serverstand ab, lehnt der Server ab und nennt den richtigen Offset.
 * Damit sind Wiederholungen und Abbrüche gleichermassen abgedeckt.
 */
class UploadSession extends Model
{
    public const STATUS_PENDING   = 'pending';
    public const STATUS_COMPLETED = 'completed';

    /** Teildateien, die so lange nicht angefasst wurden, gelten als verwaist. */
    public const LIFETIME_HOURS = 24;

    protected $fillable = [
        'token',
        'pond_id',
        'user_id',
        'link_id',
        'uploaded_by',
        'filename',
        'relative_path',
        'mime_type',
        'expected_size',
        'received_bytes',
        'status',
        'expires_at',
    ];

    protected $casts = [
        'pond_id'        => 'integer',
        'user_id'        => 'integer',
        'link_id'        => 'integer',
        'expected_size'  => 'integer',
        'received_bytes' => 'integer',
        'expires_at'     => 'datetime',
        'created_at'     => 'datetime',
        'updated_at'     => 'datetime',
    ];

    public function pond(): BelongsTo
    {
        return $this->belongsTo(Pond::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function link(): BelongsTo
    {
        return $this->belongsTo(Link::class);
    }

    public static function generateToken(): string
    {
        return Str::random(48);
    }

    /**
     * Ablageort der Teildatei.
     *
     * Liegt bewusst ausserhalb von ponds/, damit halbfertige Übertragungen
     * nie mit echten Pond-Dateien verwechselt werden.
     */
    public function partPath(): string
    {
        return 'chunks/' . $this->token . '.part';
    }

    public function partExists(): bool
    {
        return Storage::disk('local')->exists($this->partPath());
    }

    /**
     * Tatsächliche Grösse der Teildatei.
     *
     * Massgeblich ist diese, nicht received_bytes — der Zähler könnte
     * theoretisch von der Datei abweichen.
     */
    public function partSize(): int
    {
        return $this->partExists()
            ? Storage::disk('local')->size($this->partPath())
            : 0;
    }

    public function isComplete(): bool
    {
        return $this->received_bytes >= $this->expected_size;
    }

    public function isExpired(): bool
    {
        return $this->expires_at !== null && $this->expires_at->isPast();
    }

    /**
     * Teildatei und Sitzung entfernen.
     */
    public function discard(): void
    {
        Storage::disk('local')->delete($this->partPath());
        $this->delete();
    }
}
