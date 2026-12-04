<?php

namespace App\Models;

use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Contracts\Translation\HasLocalePreference;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Fortify\TwoFactorAuthenticatable;
use Illuminate\Support\Str;


class User extends Authenticatable implements MustVerifyEmail, HasLocalePreference
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasFactory, Notifiable, TwoFactorAuthenticatable;

    /**
     * Sprache, in der dieser Nutzer angeschrieben wird.
     *
     * Laravel fragt das bei `Mail::to($user)` von selbst ab. Ohne diese
     * Methode ginge eine Einladung in der Sprache dessen hinaus, der sie
     * ausloest — nicht in der des Empfaengers.
     */
    public function preferredLocale(): ?string
    {
        return in_array($this->locale, config('app.supported_locales', []), true)
            ? $this->locale
            : null;
    }

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'role_id',
        'email_verified_at',
        'must_change_password',
        'quota_bytes',
        'active',
        'locale',
        'app_layout',
        'provider',
        'provider_id',
        'provider_token',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'two_factor_secret',
        'two_factor_recovery_codes',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'must_change_password' => 'boolean',
            'active' => 'boolean',
            'quota_bytes' => 'integer',            
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
        ];
    }

    public function role()
    {
        return $this->belongsTo(Role::class);
    }

    public function ponds(){
        return $this->hasMany(Pond::class);
    }

    public function files(){
        return $this->hasMany(File::class);        
    }

    public function usedQuota(): int
    {
        return $this->files()->withTrashed()->sum('size');
    }

    /**
     * Gilt für diesen Nutzer ein Limit?
     *
     * NULL in quota_bytes heisst unbegrenzt. Der Wert kommt beim Anlegen aus
     * DEFAULT_USER_QUOTA_GB; steht der auf 0, bleibt er NULL.
     */
    public function hasQuotaLimit(): bool
    {
        return $this->quota_bytes !== null;
    }

    /**
     * Verbleibender Platz, oder null bei unbegrenzt.
     */
    public function QuotaRemaining(): ?int
    {
        if (! $this->hasQuotaLimit()) {
            return null;
        }

        return max(0, $this->quota_bytes - $this->usedQuota());
    }

    /**
     * Passt die angegebene Menge noch ins Kontingent?
     *
     * Einzige Stelle, an der das entschieden wird — die Upload-Pfade rufen
     * sie auf, statt die Rechnung jeweils selbst anzustellen.
     */
    public function canStore(int $additionalBytes): bool
    {
        if (! $this->hasQuotaLimit()) {
            return true;
        }

        return $this->usedQuota() + $additionalBytes <= $this->quota_bytes;
    }

    public function hasRole(string $roleName): bool
    {
        return $this->role && strtolower($this->role->name) === strtolower($roleName);
    }

    public function isAdmin(): bool
    {
        return $this->hasRole('admin');
    }

    public function adjustQuota(int $bytesDelta): void
    {
        // Bei unbegrenzt gibt es nichts anzupassen.
        if (! $this->hasQuotaLimit()) {
            return;
        }

        $this->quota_bytes = max(0, $this->quota_bytes + $bytesDelta);
        $this->save();
    }

    /**
     * Kontingent in Bytes, oder null bei unbegrenzt.
     */
    public function getQuotaBytes(): ?int
    {
        return $this->quota_bytes === null ? null : (int) $this->quota_bytes;
    }

    public function getUsedBytes(): int
    {
        return $this->usedQuota();
    }

    /**
     * Auslastung in Prozent. Bei unbegrenzt immer 0 — es gibt nichts
     * auszulasten.
     */
    public function quotaPercent(): float
    {
        $max = $this->getQuotaBytes();

        if ($max === null || $max <= 0) {
            return 0.0;
        }

        return round(($this->usedQuota() / $max) * 100, 2);
    }

    
    protected $appends = ['avatar'];

    public function getAvatarAttribute(): string
    {
        if ($this->avatar_url) {
            return route('avatar.show', [
                'path' => Str::after($this->avatar_url, 'avatars/'),
            ]);
        }

        $hash = md5(strtolower(trim($this->email)));

        return "https://www.gravatar.com/avatar/{$hash}?s=200&d=404";
    }
}
