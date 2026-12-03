<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

/**
 * Ein benannter Empfänger eines Links.
 *
 * Hat eine eigene Adresse, die auf denselben Link zeigt — dadurch ist bei
 * jedem Zugriff bekannt, wer ihn ausgelöst hat, ohne dass jemand ein
 * Formular ausfüllen oder ein Konto anlegen müsste.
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
        'link_id'        => 'integer',
        'open_count'     => 'integer',
        'sent_at'        => 'datetime',
        'last_opened_at' => 'datetime',
        'revoked_at'     => 'datetime',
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
     * Zugriff festhalten.
     *
     * Bewusst ohne Aktualisierung von updated_at — das ist eine Beobachtung,
     * keine Änderung am Empfänger.
     */
    public function recordOpen(): void
    {
        $this->timestamps = false;

        $this->forceFill([
            'last_opened_at' => now(),
            'open_count'     => $this->open_count + 1,
        ])->save();

        $this->timestamps = true;
    }

    /**
     * Anzeigename für Protokolle und die Zuordnung hochgeladener Dateien.
     */
    public function label(): string
    {
        return $this->name
            ? $this->name . ' <' . $this->email . '>'
            : $this->email;
    }
}
