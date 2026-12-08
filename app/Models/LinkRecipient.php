<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

/**
 * A named recipient of a link.
 *
 * Has an address of its own pointing at the same link, so every access is
 * attributed without anybody filling in a form or creating an account.
 */
class LinkRecipient extends Model
{
    protected $fillable = [
        'link_id',
        'email',
        'name',
        'token',
        'sent_at',
        'last_opened_at',
        'open_count',
        'revoked_at',
    ];

    protected $casts = [
        'link_id' => 'integer',
        'open_count' => 'integer',
        'sent_at' => 'datetime',
        'last_opened_at' => 'datetime',
        'revoked_at' => 'datetime',
    ];

    public function link(): BelongsTo
    {
        return $this->belongsTo(Link::class);
    }

    public static function generateToken(): string
    {
        return Str::random(40);
    }

    public function isRevoked(): bool
    {
        return $this->revoked_at !== null;
    }

    public function wasSent(): bool
    {
        return $this->sent_at !== null;
    }

    public function wasOpened(): bool
    {
        return $this->last_opened_at !== null;
    }

    /**
     * Records an access.
     *
     * Without touching updated_at — this is an observation, not a change
     * to the recipient.
     */
    public function recordOpen(): void
    {
        $this->timestamps = false;

        $this->forceFill([
            'last_opened_at' => now(),
            'open_count' => $this->open_count + 1,
        ])->save();

        $this->timestamps = true;
    }

    /** Display name for logs and for attributing uploaded files. */
    public function label(): string
    {
        return $this->name
            ? $this->name.' <'.$this->email.'>'
            : $this->email;
    }
}
