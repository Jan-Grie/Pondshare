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
     * Standard-Kontingent für neue Nutzer, oder null bei unbegrenzt.
     *
     * Zwei Quellen, bewusst in dieser Reihenfolge: Ein im Admin-Bereich
     * gesetzter Wert hat Vorrang. Ist dort nichts hinterlegt, gilt
     * DEFAULT_USER_QUOTA_GB aus der Umgebung — so lässt sich eine
     * Installation per Portainer-Stack vorkonfigurieren, ohne dass jemand
     * sich erst anmelden muss.
     */
    public static function defaultQuotaBytes(): ?int
    {
        $configured = static::getValue('default_quota_bytes');

        if ($configured !== null && $configured !== '') {
            // 0 im Admin-Bereich heisst hier ebenfalls unbegrenzt.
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
     * Darf eine Anmeldung über Google oder Entra ein Konto anlegen, auch
     * wenn die offene Registrierung aus ist?
     *
     * Die beiden Dinge sind nicht dasselbe. "Registrierung aus" heisst:
     * niemand legt sich hier selbst ein Konto mit Passwort an. Ein
     * Identitätsanbieter ist aber kein offenes Internet, sondern eine Menge,
     * die vorher jemand bestimmt hat — wer dort ein Konto hat, gehört dazu.
     *
     * Die erlaubten Domains gelten trotzdem weiter. Dieser Schalter macht
     * aus SSO keine Hintertür, er trennt nur zwei Fragen, die vorher an
     * einem Schalter hingen.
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

    public static function appLogoUrl(): ?string
    {
        return static::getValue('app_logo', null);
    }

    /** Hintergrundbild der Anmeldeseite und der oeffentlichen Link-Seiten. */
    public static function appBackgroundUrl(): ?string
    {
        $wert = static::getValue('app_background', null);

        return ($wert && $wert !== 'default') ? $wert : null;
    }

    /**
     * Liegt ein Schleier ueber dem Hintergrundbild?
     *
     * Vorgabe ja. Er haelt die Karte lesbar, unabhaengig davon, welches
     * Bild jemand hochlaedt — nimmt einem gestalteten Bild aber die Wirkung.
     * Wer weiss, was er tut, schaltet ihn ab.
     */
    public static function appBackgroundVeil(): bool
    {
        $wert = static::getValue('app_background_veil', '1');

        return $wert === null || $wert === '' ? true : (bool) $wert;
    }

    /** Primaerfarbe der Installation, als Hexwert. */
    public static function appPrimaryColor(): ?string
    {
        return \App\Support\BrandPalette::normalise(static::getValue('app_primary_color', null));
    }

    /**
     * Traegt diese Installation eine fremde Marke?
     *
     * Dann steht auf den oeffentlichen Seiten eine Zeile, die Pondshare
     * nennt. Absichtlich "oder" statt "und": Wer nur den Namen aendert,
     * aber kein Logo hinterlegt, hat Pondshare ebenso unsichtbar gemacht.
     */
    public static function isWhiteLabelled(): bool
    {
        $logo = static::appLogoUrl();
        $hatLogo = $logo && $logo !== 'default';

        $hatEigenenNamen = static::appName() !== 'Pondshare';

        return $hatLogo || $hatEigenenNamen;
    }

    /**
     * Grösste zulässige Einzeldatei.
     *
     * Seit der Umstellung auf stückweise Übertragung sagen
     * upload_max_filesize und post_max_size nichts mehr über die mögliche
     * Dateigrösse aus — sie begrenzen nur noch ein einzelnes Stück. Das
     * eigentliche Limit gehört deshalb in die Anwendung und ist hier
     * konfigurierbar.
     *
     * Standard: 5 GB.
     */
    public static function maxUploadBytes(): int
    {
        return (int) static::getValue('max_upload_bytes', 5 * 1024 ** 3);
    }

    /**
     * Grösse eines einzelnen Stücks.
     *
     * Klein genug, um unter jedem vernünftigen post_max_size und
     * Proxy-Limit zu bleiben; gross genug, um den Overhead pro Anfrage
     * nicht dominieren zu lassen.
     */
    public static function uploadChunkBytes(): int
    {
        return (int) static::getValue('upload_chunk_bytes', 5 * 1024 * 1024);
    }
}
