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
