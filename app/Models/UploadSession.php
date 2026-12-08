<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * A running chunked transfer.
 *
 * The chunks are appended to a part file one after another. With every
 * chunk the client reports the offset it starts at; if that differs from
 * the server's state, the server rejects it and names the correct offset.
 * That covers retries and aborts alike.
 */
class UploadSession extends Model
{
    public const STATUS_PENDING = 'pending';

    public const STATUS_COMPLETED = 'completed';

    /** Part files untouched for this long count as orphaned. */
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
        'pond_id' => 'integer',
        'user_id' => 'integer',
        'link_id' => 'integer',
        'expected_size' => 'integer',
        'received_bytes' => 'integer',
        'expires_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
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
     * Where the part file is stored.
     *
     * Outside ponds/ on purpose, so half-finished transfers are never
     * mistaken for real pond files.
     */
    public function partPath(): string
    {
        return 'chunks/'.$this->token.'.part';
    }

    public function partExists(): bool
    {
        return Storage::disk('local')->exists($this->partPath());
    }

    /**
     * Actual size of the part file.
     *
     * This one decides, not received_bytes — the counter could in theory
     * differ from the file.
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

    /** Removes part file and session. */
    public function discard(): void
    {
        Storage::disk('local')->delete($this->partPath());
        $this->delete();
    }
}
