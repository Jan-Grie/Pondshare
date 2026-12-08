<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SystemSetting extends Model
{
    protected $table = 'settings';

    protected $primaryKey = 'key';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = ['key', 'value'];

    public $timestamps = true;

    protected static function getValue(string $key, $default = null)
    {
        $row = static::find($key);

        return $row ? $row->value : $default;
    }

    protected static function setValue(string $key, $value): void
    {
        static::updateOrCreate(
            ['key' => $key],
            ['value' => $value]
        );
    }

    public static function forcePasswordForLinks(): bool
    {
        return (bool) static::getValue('force_password_for_all_links', false);
    }

    public static function minLinkPasswordLength(): int
    {
        return (int) static::getValue('link_password_min_length', 8);
    }

    public static function defaultLinkExpirationDays(): int
    {
        return (int) static::getValue('default_link_expiration_days', 30);
    }

    public static function maxLinkExpirationDays(): int
    {
        return (int) static::getValue('max_links_expiration_days', 365);
    }

    /**
     * Default quota for new users, or null for unlimited.
     *
     * Two sources in this order: a value set in the admin area wins. With
     * nothing stored there, DEFAULT_USER_QUOTA_GB from the environment
     * applies, so an installation can be preconfigured from a stack file.
     */
    public static function defaultQuotaBytes(): ?int
    {
        $configured = static::getValue('default_quota_bytes');

        if ($configured !== null && $configured !== '') {
            // 0 in the admin area also means unlimited.
            return (int) $configured > 0 ? (int) $configured : null;
        }

        return config('pondshare.default_user_quota_bytes');
    }

    public static function quotaWarningThresholdPercent(): int
    {
        return (int) static::getValue('quota_email_warning_threshold', 80);
    }

    public static function isRegistrationEnabled(): bool
    {
        return (bool) static::getValue('registration_enabled', false);
    }

    /**
     * May a sign-in through Google or Entra create an account even when
     * open registration is off?
     *
     * The two are not the same. "Registration off" means nobody creates an
     * account with a password here. An identity provider is not the open
     * internet but a set somebody decided on beforehand.
     *
     * The allowed domains still apply.
     */
    public static function isSsoAutoProvisionEnabled(): bool
    {
        return (bool) static::getValue('sso_auto_provision', false);
    }

    public static function canRegisterEmail(string $email): bool
    {
        if (! static::getValue('restrict_registration_to_domains', false)) {
            return true;
        }

        $domain = strtolower(substr(strrchr($email, '@'), 1));

        return AllowedEmailDomain::where('domain', $domain)->exists();
    }

    public static function requireExpiryForLinks(): bool
    {
        return (bool) static::getValue('require_expiry_for_links', false);
    }

    public static function appName(): string
    {
        return (string) static::getValue('app_name', config('app.name'));
    }

    /**
     * Name of the company running this installation.
     *
     * Shown on public link pages next to the person who shared the files.
     */
    public static function appCompany(): ?string
    {
        $wert = trim((string) static::getValue('app_company', ''));

        return $wert !== '' ? $wert : null;
    }

    public static function appLogoUrl(): ?string
    {
        return static::getValue('app_logo', null);
    }

    /** Background image of the sign-in page and the public link pages. */
    public static function appBackgroundUrl(): ?string
    {
        $wert = static::getValue('app_background', null);

        return ($wert && $wert !== 'default') ? $wert : null;
    }

    /**
     * Is there a veil over the background image?
     *
     * On by default: it keeps the card readable whatever image somebody
     * uploads, at the cost of the image's own effect.
     */
    public static function appBackgroundVeil(): bool
    {
        $wert = static::getValue('app_background_veil', '1');

        return $wert === null || $wert === '' ? true : (bool) $wert;
    }

    /** Primary colour of the installation, as a hex value. */
    public static function appPrimaryColor(): ?string
    {
        return \App\Support\BrandPalette::normalise(static::getValue('app_primary_color', null));
    }

    /**
     * Does this installation carry somebody else's brand?
     *
     * If so, the public pages carry a line naming Pondshare. "Or" rather
     * than "and": changing only the name hides Pondshare just as well.
     */
    public static function isWhiteLabelled(): bool
    {
        $logo = static::appLogoUrl();
        $hatLogo = $logo && $logo !== 'default';

        $hatEigenenNamen = static::appName() !== 'Pondshare';

        return $hatLogo || $hatEigenenNamen;
    }

    /**
     * Largest allowed single file.
     *
     * With chunked transfer, upload_max_filesize and post_max_size say
     * nothing about the possible file size — they only limit a single
     * chunk. The real limit belongs to the application and is configured
     * here. Default: 5 GB.
     */
    public static function maxUploadBytes(): int
    {
        return (int) static::getValue('max_upload_bytes', 5 * 1024 ** 3);
    }

    /**
     * Size of a single chunk.
     *
     * Small enough to stay below any sensible post_max_size and proxy
     * limit, large enough not to be dominated by per-request overhead.
     */
    public static function uploadChunkBytes(): int
    {
        return (int) static::getValue('upload_chunk_bytes', 5 * 1024 * 1024);
    }
}
