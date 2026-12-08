<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * A link to a pond.
 *
 * What a link may do is stored in can_download / can_upload, which also
 * allows the combination that used to need two separate links: downloading
 * AND uploading through the same address.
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
        'pond_id' => 'integer',
        'password_enabled' => 'boolean',
        'can_download' => 'boolean',
        'can_upload' => 'boolean',
        'expires_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
        'download_count' => 'integer',
        'upload_count' => 'integer',
    ];

    protected $attributes = [
        'can_download' => true,
        'can_upload' => false,
        'password_enabled' => false,
        'download_count' => 0,
        'upload_count' => 0,
    ];

    public function pond()
    {
        return $this->belongsTo(Pond::class);
    }

    public function recipients()
    {
        return $this->hasMany(LinkRecipient::class);
    }

    /** Recipients whose access is not revoked. */
    public function activeRecipients()
    {
        return $this->hasMany(LinkRecipient::class)->whereNull('revoked_at');
    }

    // ------------------------------------------------------------------
    // Capabilities
    // ------------------------------------------------------------------

    public function allowsDownload(): bool
    {
        return (bool) $this->can_download;
    }

    public function allowsUpload(): bool
    {
        return (bool) $this->can_upload;
    }

    /** Does the link allow both? Then it needs the combined view. */
    public function allowsBoth(): bool
    {
        return $this->allowsDownload() && $this->allowsUpload();
    }

    /** Short form for display and tests. */
    public function capabilities(): array
    {
        return array_values(array_filter([
            $this->allowsDownload() ? 'download' : null,
            $this->allowsUpload() ? 'upload' : null,
        ]));
    }

    // ------------------------------------------------------------------
    // Validity
    // ------------------------------------------------------------------

    public function isExpired(): bool
    {
        return $this->expires_at !== null && $this->expires_at->isPast();
    }

    /** Usable means: not expired and at least one capability. */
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
    // Counters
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
    // Password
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
     * Key under which a passed password check is stored in the session.
     * Bound to the token so unlocking one link does not count for another.
     */
    public function sessionUnlockKey(): string
    {
        return 'link_unlocked_'.$this->token;
    }

    /** Key for the name an external uploader gave. */
    public function sessionUploaderKey(): string
    {
        return 'link_uploader_'.$this->token;
    }
}
