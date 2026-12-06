<?php

use App\Models\SystemSetting;
use App\Models\User;
use App\Services\ManagedSettings;
use Illuminate\Support\Facades\Crypt;

/**
 * Einstellungen, die aus der Datenbank kommen duerfen.
 *
 * Hier haengt eine Rangfolge dran — Riegel, Datenbank, Umgebung, Vorgabe —
 * und bei Rangfolgen irrt man sich lautlos: Es kommt immer irgendein Wert
 * heraus, nur eben der falsche.
 */
function dienst(): ManagedSettings
{
    return app(ManagedSettings::class);
}

// -----------------------------------------------------------------------
// Rangfolge
// -----------------------------------------------------------------------

test('without anything stored the default applies', function () {
    expect(dienst()->wert('mail', 'mail_port'))->toBe(587);
    expect(dienst()->wert('mail', 'mail_from_name'))->toBe('Pondshare');
});

// MAIL_MAILER steht in phpunit.xml auf "array", damit im Test nichts
// hinausgeht. Genau das muss die Rangfolge auch durchreichen.
test('the environment wins when nothing is stored', function () {
    expect(dienst()->wert('mail', 'mail_mailer'))->toBe('array');
});

test('a stored value beats the default', function () {
    dienst()->speichern('mail', ['mail_port' => 2525]);

    expect(dienst()->wert('mail', 'mail_port'))->toBe(2525);
});

test('an empty field does not overwrite the configuration', function () {
    config(['mail.mailers.smtp.host' => 'aus-der-datei.example.com']);

    dienst()->anwenden();

    // mail_host ist nirgends gesetzt — die Vorgabe aus der
    // Konfigurationsdatei muss stehen bleiben, nicht auf null fallen.
    expect(config('mail.mailers.smtp.host'))->toBe('aus-der-datei.example.com');
});

test('what is stored lands in the configuration', function () {
    dienst()->speichern('mail', [
        'mail_host' => 'smtp.example.com',
        'mail_port' => 2525,
    ]);

    dienst()->anwenden();

    expect(config('mail.mailers.smtp.host'))->toBe('smtp.example.com');
    expect(config('mail.mailers.smtp.port'))->toBe(2525);
});

// -----------------------------------------------------------------------
// Der Riegel
// -----------------------------------------------------------------------

test('a locked area ignores what is stored', function () {
    dienst()->speichern('mail', ['mail_host' => 'aus-der-datenbank.example.com']);

    config(['managed.locked' => ['mail']]);

    // Frischer Dienst, damit nichts aus dem Gedaechtnis kommt.
    $neu = new ManagedSettings;

    expect($neu->gesperrt('mail'))->toBeTrue();
    expect($neu->wert('mail', 'mail_host'))->not->toBe('aus-der-datenbank.example.com');
});

test('a locked area refuses to be written', function () {
    config(['managed.locked' => ['mail']]);

    $dienst = new ManagedSettings;
    $dienst->speichern('mail', ['mail_host' => 'versuch.example.com']);

    expect(SystemSetting::find('mail_host'))->toBeNull();
});

test('the endpoint refuses a locked area', function () {
    config(['managed.locked' => ['mail']]);

    $this->actingAs(User::factory()->admin()->create())
        ->patch(route('system.managed.update', 'mail'), ['mail_host' => 'x.example.com'])
        ->assertForbidden();
});

// -----------------------------------------------------------------------
// Geheimnisse
// -----------------------------------------------------------------------

test('a secret is stored encrypted', function () {
    dienst()->speichern('mail', ['mail_password' => 'offenes-geheimnis']);

    $abgelegt = SystemSetting::find('mail_password')->value;

    expect($abgelegt)->toStartWith('enc:');
    expect($abgelegt)->not->toContain('offenes-geheimnis');
    expect(Crypt::decryptString(substr($abgelegt, 4)))->toBe('offenes-geheimnis');
    expect(dienst()->wert('mail', 'mail_password'))->toBe('offenes-geheimnis');
});

// Sonst muesste man bei jeder Aenderung am Host das Passwort neu eintippen.
test('an empty secret keeps the stored one', function () {
    dienst()->speichern('mail', ['mail_password' => 'bleibt-stehen']);
    dienst()->speichern('mail', ['mail_password' => '', 'mail_host' => 'neu.example.com']);

    expect(dienst()->wert('mail', 'mail_password'))->toBe('bleibt-stehen');
    expect(dienst()->wert('mail', 'mail_host'))->toBe('neu.example.com');
});

test('a secret never reaches the browser', function () {
    dienst()->speichern('mail', ['mail_password' => 'geht-niemanden-etwas-an']);

    $darstellung = dienst()->fuerOberflaeche('mail');
    $passwort = collect($darstellung['fields'])->firstWhere('key', 'mail_password');

    expect($passwort['value'])->toBeNull();
    expect($passwort['is_set'])->toBeTrue();
    expect(json_encode($darstellung))->not->toContain('geht-niemanden-etwas-an');
});

// -----------------------------------------------------------------------
// Zugang
// -----------------------------------------------------------------------

test('only an administrator may change these', function () {
    $this->actingAs(User::factory()->create())
        ->patch(route('system.managed.update', 'mail'), ['mail_host' => 'x.example.com'])
        ->assertForbidden();

    expect(SystemSetting::find('mail_host'))->toBeNull();
});

test('the settings page carries the area', function () {
    dienst()->speichern('mail', ['mail_host' => 'smtp.example.com']);

    $props = $this->actingAs(User::factory()->admin()->create())
        ->get(route('system.management'))
        ->viewData('page')['props'];

    $felder = collect($props['managed']['mail']['fields']);

    expect($props['managed']['mail']['locked'])->toBeFalse();
    expect($felder->firstWhere('key', 'mail_host')['value'])->toBe('smtp.example.com');
});

// -----------------------------------------------------------------------
// Die uebrigen Bereiche
// -----------------------------------------------------------------------

// Genau der Weg, der heute von Hand schiefging: Zugangsdaten eintragen,
// Knopf erscheint.
test('google credentials from the database light up the button', function () {
    dienst()->speichern('sso', [
        'google_client_id' => 'id-aus-der-datenbank',
        'google_client_secret' => 'geheim',
    ]);

    // In der Anwendung bootet jede Anfrage die Provider neu, die Werte
    // greifen also ab dem naechsten Aufruf. Im Test bleibt dieselbe
    // Anwendung stehen — deshalb hier von Hand.
    dienst()->anwenden();

    $props = $this->get(route('login'))->viewData('page')['props'];

    expect($props['socialProviders']['google'])->toBeTrue();
});

// Die Rueckkehradresse von Hand einzutippen war die Fehlerquelle — jede
// Abweichung quittiert Google mit redirect_uri_mismatch.
test('the redirect uri comes from the installation address', function () {
    // Der Provider hat beim Hochfahren schon einmal abgeleitet; fuer die
    // Probe muss das Feld wieder leer sein.
    config([
        'app.url' => 'https://share.example.com/',
        'services.google.redirect' => null,
        'services.azure.redirect' => null,
    ]);

    app(App\Providers\ManagedSettingsServiceProvider::class, ['app' => app()])->boot();

    expect(config('services.google.redirect'))
        ->toBe('https://share.example.com/auth/google/callback');
    expect(config('services.azure.redirect'))
        ->toBe('https://share.example.com/auth/azure/callback');
});

test('an explicitly set redirect uri wins', function () {
    config([
        'app.url' => 'https://share.example.com',
        'services.google.redirect' => 'https://anders.example.com/zurueck',
    ]);

    app(App\Providers\ManagedSettingsServiceProvider::class, ['app' => app()])->boot();

    expect(config('services.google.redirect'))
        ->toBe('https://anders.example.com/zurueck');
});

test('the virus scanner can be switched from the database', function () {
    dienst()->speichern('clamav', [
        'clamav_enabled' => true,
        'clamav_socket' => 'tcp://scanner.example.com:3310',
    ]);

    dienst()->anwenden();

    expect(config('clamav.enabled'))->toBeTrue();
    expect(config('clamav.socket'))->toBe('tcp://scanner.example.com:3310');
});

// Stand bis Dezember 2026 fest auf 'de', egal wie die Installation
// eingestellt war.
test('a new account follows the configured language', function () {
    dienst()->speichern('locale', ['default_locale' => 'nl']);
    dienst()->anwenden();

    $this->actingAs(User::factory()->admin()->create())
        ->post(route('users.store'), [
            'name' => 'Neue Person',
            'email' => 'neu@example.com',
            'password' => 'ein-langes-passwort',
            'role_id' => App\Models\Role::where('name', 'default_user')->value('id'),
            'quota_gb' => 5,
            'active' => true,
        ]);

    expect(User::where('email', 'neu@example.com')->value('locale'))->toBe('nl');
});

test('an unknown area is not there', function () {
    $this->actingAs(User::factory()->admin()->create())
        ->patch(route('system.managed.update', 'gibtsnicht'), [])
        ->assertNotFound();
});

test('an administrator saves through the endpoint', function () {
    $this->actingAs(User::factory()->admin()->create())
        ->patch(route('system.managed.update', 'mail'), [
            'mail_mailer' => 'smtp',
            'mail_host' => 'smtp.example.com',
            'mail_port' => 587,
            'mail_from_address' => 'post@example.com',
        ])
        ->assertRedirect();

    expect(dienst()->wert('mail', 'mail_host'))->toBe('smtp.example.com');
    expect(dienst()->wert('mail', 'mail_from_address'))->toBe('post@example.com');
});

test('a nonsensical value is refused', function () {
    $this->actingAs(User::factory()->admin()->create())
        ->patch(route('system.managed.update', 'mail'), [
            'mail_port' => 999999,
            'mail_from_address' => 'keine-adresse',
            'mail_mailer' => 'brieftaube',
        ])
        ->assertSessionHasErrors(['mail_port', 'mail_from_address', 'mail_mailer']);
});

// -----------------------------------------------------------------------
// Mail-Schema
// -----------------------------------------------------------------------

// Symfony Mailer kennt fuer den smtp-Transport genau zwei Schemata. Stand
// hier "tls" — der alte Name aus Laravel 10 —, scheiterte jeder Versand
// mit: The "tls" scheme is not supported.
test('the offered mail schemes are ones the mailer accepts', function () {
    $erlaubt = ['smtp', 'smtps'];
    $angeboten = config('managed.groups.mail.fields.mail_scheme.options');

    expect($angeboten)->toBe($erlaubt);
    expect(config('managed.groups.mail.fields.mail_scheme.default'))
        ->toBeIn($erlaubt);
});

test('what lands in the configuration is a valid scheme', function () {
    dienst()->speichern('mail', ['mail_scheme' => 'smtps']);
    dienst()->anwenden();

    expect(config('mail.mailers.smtp.scheme'))->toBeIn(['smtp', 'smtps']);
});

// Ein alter, gespeicherter Wert darf nicht stehen bleiben.
test('a stored tls is migrated to smtp', function () {
    SystemSetting::updateOrCreate(['key' => 'mail_scheme'], ['value' => 'tls']);

    require database_path('migrations/2026_12_06_150000_repair_mail_scheme.php');
    (require database_path('migrations/2026_12_06_150000_repair_mail_scheme.php'))->up();

    expect(SystemSetting::find('mail_scheme')->value)->toBe('smtp');
});
