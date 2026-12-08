<?php

use App\Models\SystemSetting;
use App\Models\User;
use App\Services\ManagedSettings;
use Illuminate\Support\Facades\Crypt;

/**
 * Settings that may come from the database.
 *
 * There is an order of precedence behind this — lock, database,
 * environment, default — and with an order of precedence a mistake stays
 * quiet: some value always comes out, just the wrong one.
 */
function dienst(): ManagedSettings
{
    return app(ManagedSettings::class);
}

// -----------------------------------------------------------------------
// Order of precedence
// -----------------------------------------------------------------------

test('without anything stored the default applies', function () {
    expect(dienst()->wert('mail', 'mail_port'))->toBe(587);
    expect(dienst()->wert('mail', 'mail_from_name'))->toBe('Pondshare');
});

// MAIL_MAILER is set to "array" in phpunit.xml so no mail leaves during
// tests. The order of precedence has to pass exactly that through.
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

    // mail_host is set nowhere — the default from the configuration file
    // has to stay instead of falling back to null.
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
// The lock
// -----------------------------------------------------------------------

test('a locked area ignores what is stored', function () {
    dienst()->speichern('mail', ['mail_host' => 'aus-der-datenbank.example.com']);

    config(['managed.locked' => ['mail']]);

    // A fresh service so nothing comes from memory.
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
// Secrets
// -----------------------------------------------------------------------

test('a secret is stored encrypted', function () {
    dienst()->speichern('mail', ['mail_password' => 'offenes-geheimnis']);

    $abgelegt = SystemSetting::find('mail_password')->value;

    expect($abgelegt)->toStartWith('enc:');
    expect($abgelegt)->not->toContain('offenes-geheimnis');
    expect(Crypt::decryptString(substr($abgelegt, 4)))->toBe('offenes-geheimnis');
    expect(dienst()->wert('mail', 'mail_password'))->toBe('offenes-geheimnis');
});

// Otherwise the password would have to be typed again on every change.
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
// Access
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
// The remaining groups
// -----------------------------------------------------------------------

// Credentials go in, the button appears.
test('google credentials from the database light up the button', function () {
    dienst()->speichern('sso', [
        'google_client_id' => 'id-aus-der-datenbank',
        'google_client_secret' => 'geheim',
    ]);

    // In the application every request boots the providers again, so the
    // values apply from the next call. In the test the same application
    // stays up, hence by hand here.
    dienst()->anwenden();

    $props = $this->get(route('login'))->viewData('page')['props'];

    expect($props['socialProviders']['google'])->toBeTrue();
});

// Typing the callback address by hand was the source of errors — any
// deviation is answered by Google with redirect_uri_mismatch.
test('the redirect uri comes from the installation address', function () {
    // The provider derived it once while booting; for this check the field
    // has to be empty again.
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

// A new account has to follow the language of the installation.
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

// Symfony Mailer knows exactly two schemes for the smtp transport. With
// "tls" — the old name from Laravel 10 — every send fails with:
// The "tls" scheme is not supported.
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

// An old stored value must not stay.
test('a stored tls is migrated to smtp', function () {
    SystemSetting::updateOrCreate(['key' => 'mail_scheme'], ['value' => 'tls']);

    require database_path('migrations/2026_12_06_150000_repair_mail_scheme.php');
    (require database_path('migrations/2026_12_06_150000_repair_mail_scheme.php'))->up();

    expect(SystemSetting::find('mail_scheme')->value)->toBe('smtp');
});
