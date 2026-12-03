<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * Ein Link auf einen Pond.
 *
 * Ersetzt ShareLink und ExternalUploadLink, die bis auf den Zähler identisch
 * waren. Was ein Link darf, steht in can_download / can_upload — damit ist
 * auch die Kombination möglich, die vorher zwei getrennte Links brauchte:
 * herunterladen UND hochladen über dieselbe Adresse.
 */
class Link extends Model
{
    use HasFactory;

    protected $table = 'links';

    protected $fillable = [
        'pond_id',
        'name',
        'token',
        'password_enabled',
        'password_hash',
        'expires_at',
        'can_download',
        'can_upload',
        'download_count',
        'upload_count',
    ];

    protected $casts = [
        'pond_id'          => 'integer',
        'password_enabled' => 'boolean',
        'can_download'     => 'boolean',
        'can_upload'       => 'boolean',
        'expires_at'       => 'datetime',
        'created_at'       => 'datetime',
        'updated_at'       => 'datetime',
        'download_count'   => 'integer',
        'upload_count'     => 'integer',
    ];

    protected $attributes = [
        'can_download'     => true,
        'can_upload'       => false,
        'password_enabled' => false,
        'download_count'   => 0,
        'upload_count'     => 0,
    ];

    public function pond()
    {
        return $this->belongsTo(Pond::class);
    }

    public function recipients()
    {
        return $this->hasMany(LinkRecipient::class);
    }

    /**
     * Empfänger, deren Zugang nicht gesperrt ist.
     */
    public function activeRecipients()
    {
        return $this->hasMany(LinkRecipient::class)->whereNull('revoked_at');
    }

    // ------------------------------------------------------------------
    // Fähigkeiten
    // ------------------------------------------------------------------

    public function allowsDownload(): bool
    {
        return (bool) $this->can_download;
    }

    public function allowsUpload(): bool
    {
        return (bool) $this->can_upload;
    }

    /**
     * Erlaubt der Link beides? Dann braucht er die kombinierte Ansicht.
     */
    public function allowsBoth(): bool
    {
        return $this->allowsDownload() && $this->allowsUpload();
    }

    /**
     * Kurzform für Anzeige und Tests.
     */
    public function capabilities(): array
    {
        return array_values(array_filter([
            $this->allowsDownload() ? 'download' : null,
            $this->allowsUpload() ? 'upload' : null,
        ]));
    }

    // ------------------------------------------------------------------
    // Gültigkeit
    // ------------------------------------------------------------------

    public function isExpired(): bool
    {
        return $this->expires_at !== null && $this->expires_at->isPast();
    }

    /**
     * Nutzbar heißt: nicht abgelaufen und mindestens eine Fähigkeit.
     */
    public function isUsable(): bool
    {
        return ! $this->isExpired()
            && ($this->allowsDownload() || $this->allowsUpload());
    }

    public function extendExpiration(int $days): void
    {
        $this->expires_at = $this->expires_at
            ? $this->expires_at->addDays($days)
            : Carbon::now()->addDays($days);

        $this->save();
    }

    public function scopeActive($query)
    {
        return $query->where(function ($q) {
            $q->whereNull('expires_at')
              ->orWhere('expires_at', '>', Carbon::now());
        });
    }

    // ------------------------------------------------------------------
    // Zähler
    // ------------------------------------------------------------------

    public function incrementDownloadCount(): void
    {
        $this->increment('download_count');
    }

    public function incrementUploadCount(): void
    {
        $this->increment('upload_count');
    }

    // ------------------------------------------------------------------
    // Passwort
    // ------------------------------------------------------------------

    public function isPasswordProtected(): bool
    {
        return $this->password_enabled === true;
    }

    public function checkPassword(string $plainPassword): bool
    {
        if (! $this->password_enabled || ! $this->password_hash) {
            return true;
        }

        return Hash::check($plainPassword, $this->password_hash);
    }

    public function setPassword(string $plainPassword): void
    {
        $this->password_enabled = true;
        $this->password_hash = Hash::make($plainPassword);
        $this->save();
    }

    public function removePassword(): void
    {
        $this->password_enabled = false;
        $this->password_hash = null;
        $this->save();
    }

    // ------------------------------------------------------------------
    // Token
    // ------------------------------------------------------------------

    public static function generateToken(): string
    {
        return Str::random(32);
    }

    public function regenerateToken(): void
    {
        $this->token = static::generateToken();
        $this->save();
    }

    /**
     * Schlüssel, unter dem die bestandene Passwortprüfung in der Session
     * hinterlegt wird. Bewusst an den Token gebunden, damit das Entsperren
     * eines Links nicht für einen anderen gilt.
     */
    public function sessionUnlockKey(): string
    {
        return 'link_unlocked_' . $this->token;
    }

    /**
     * Schlüssel für den Namen, den ein externer Uploader angegeben hat.
     */
    public function sessionUploaderKey(): string
    {
        return 'link_uploader_' . $this->token;
    }
}
