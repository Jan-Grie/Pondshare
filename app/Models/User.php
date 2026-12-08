<?php

namespace App\Models;

use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Contracts\Translation\HasLocalePreference;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Str;
use Laravel\Fortify\TwoFactorAuthenticatable;

class User extends Authenticatable implements HasLocalePreference, MustVerifyEmail
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasFactory, Notifiable, TwoFactorAuthenticatable;

    /**
     * Language this user is written to in.
     *
     * Laravel asks for this on `Mail::to($user)`. Without this method an
     * invitation would go out in the language of whoever triggers it
     * rather than that of the recipient.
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

    public function ponds()
    {
        return $this->hasMany(Pond::class);
    }

    public function files()
    {
        return $this->hasMany(File::class);
    }

    public function usedQuota(): int
    {
        return $this->files()->withTrashed()->sum('size');
    }

    /**
     * Does a limit apply to this user?
     *
     * NULL in quota_bytes means unlimited. The value comes from
     * DEFAULT_USER_QUOTA_GB on creation; with 0 there it stays NULL.
     */
    public function hasQuotaLimit(): bool
    {
        return $this->quota_bytes !== null;
    }

    /** Space left, or null for unlimited. */
    public function QuotaRemaining(): ?int
    {
        if (! $this->hasQuotaLimit()) {
            return null;
        }

        return max(0, $this->quota_bytes - $this->usedQuota());
    }

    /**
     * Does the given amount still fit into the quota?
     *
     * The only place where this is decided — the upload paths call it
     * instead of doing the arithmetic themselves.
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
        // With unlimited there is nothing to adjust.
        if (! $this->hasQuotaLimit()) {
            return;
        }

        $this->quota_bytes = max(0, $this->quota_bytes + $bytesDelta);
        $this->save();
    }

    /** Quota in bytes, or null for unlimited. */
    public function getQuotaBytes(): ?int
    {
        return $this->quota_bytes === null ? null : (int) $this->quota_bytes;
    }

    public function getUsedBytes(): int
    {
        return $this->usedQuota();
    }

    /**
     * Usage in percent. Always 0 for unlimited — there is nothing to use
     * up.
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
