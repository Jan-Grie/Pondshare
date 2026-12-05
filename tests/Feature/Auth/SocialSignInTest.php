<?php

use App\Http\Controllers\Auth\SocialAuthController;
use App\Models\AllowedEmailDomain;
use App\Models\Role;
use App\Models\User;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as SocialiteUser;

/**
 * Wer darf sich ueber Google oder Microsoft anmelden?
 *
 * Google ist kein abgeschlossener Mandant: Ohne Regeln koennte sich jedes
 * Konto der Welt anmelden. Die Regeln liegen in findOrCreate, und seit
 * Dezember 2026 laeuft Azure durch denselben Weg — vorher legte es Konten
 * ganz ohne Pruefung an.
 */
function sozialerNutzer(string $email, string $name = 'Test Person'): SocialiteUser
{
    $u = new SocialiteUser;
    $u->id = 'ext-'.md5($email);
    $u->name = $name;
    $u->email = $email;
    $u->token = 'tok';
    $u->avatar = null;

    return $u;
}

/** Ruft die geschuetzte Methode auf, ohne einen echten OAuth-Umlauf. */
function anmelden(SocialiteUser $nutzer, string $provider = 'google'): mixed
{
    $c = new SocialAuthController;
    $m = new ReflectionMethod($c, 'findOrCreate');
    $m->setAccessible(true);

    return $m->invoke($c, $nutzer, $provider, 'Fallback');
}

// -----------------------------------------------------------------------
// Neue Konten
// -----------------------------------------------------------------------

test('no account is created while registration is switched off', function () {
    einstellung('registration_enabled', '0');

    $ergebnis = anmelden(sozialerNutzer('neu@example.com'));

    expect($ergebnis)->not->toBeInstanceOf(User::class);
    expect(User::where('email', 'neu@example.com')->exists())->toBeFalse();
});

test('an open registration creates an ordinary user', function () {
    einstellung('registration_enabled', '1');
    einstellung('restrict_registration_to_domains', '0');

    $nutzer = anmelden(sozialerNutzer('neu@example.com'));

    expect($nutzer)->toBeInstanceOf(User::class);
    expect($nutzer->role_id)->toBe(Role::where('name', 'default_user')->value('id'));
    expect((bool) $nutzer->active)->toBeTrue();
    expect($nutzer->provider)->toBe('google');
});

test('a domain that is not on the list stays out', function () {
    einstellung('registration_enabled', '1');
    einstellung('restrict_registration_to_domains', '1');
    AllowedEmailDomain::create(['domain' => 'erlaubt.example.com']);

    expect(anmelden(sozialerNutzer('wer@fremd.example.com')))
        ->not->toBeInstanceOf(User::class);

    expect(anmelden(sozialerNutzer('wer@erlaubt.example.com')))
        ->toBeInstanceOf(User::class);
});

// Diese Regel galt fuer Azure vorher nicht — Microsoft-Konten entstanden
// ohne jede Pruefung.
test('the same rules apply to microsoft', function () {
    einstellung('registration_enabled', '0');

    expect(anmelden(sozialerNutzer('neu@example.com'), 'azure'))
        ->not->toBeInstanceOf(User::class);
});

// -----------------------------------------------------------------------
// SSO darf Konten anlegen, ohne die Registrierung zu oeffnen
// -----------------------------------------------------------------------

// "Registrierung aus" heisst: niemand legt sich selbst ein Konto mit
// Passwort an. Ein Identitaetsanbieter ist aber kein offenes Internet.
// Seit Dezember 2026 sind das zwei Schalter.
test('the sso switch creates accounts while registration stays closed', function () {
    einstellung('registration_enabled', '0');
    einstellung('restrict_registration_to_domains', '0');
    einstellung('sso_auto_provision', '1');

    $nutzer = anmelden(sozialerNutzer('neu@example.com'));

    expect($nutzer)->toBeInstanceOf(User::class);
    expect($nutzer->role_id)->toBe(Role::where('name', 'default_user')->value('id'));
});

test('the sso switch works for microsoft too', function () {
    einstellung('registration_enabled', '0');
    einstellung('restrict_registration_to_domains', '0');
    einstellung('sso_auto_provision', '1');

    expect(anmelden(sozialerNutzer('neu@example.com'), 'azure'))
        ->toBeInstanceOf(User::class);
});

// Der Schalter trennt zwei Fragen, er hebelt nicht die dritte aus.
test('the sso switch does not override the allowed domains', function () {
    einstellung('registration_enabled', '0');
    einstellung('restrict_registration_to_domains', '1');
    einstellung('sso_auto_provision', '1');
    AllowedEmailDomain::create(['domain' => 'erlaubt.example.com']);

    expect(anmelden(sozialerNutzer('wer@fremd.example.com')))
        ->not->toBeInstanceOf(User::class);

    expect(anmelden(sozialerNutzer('wer@erlaubt.example.com')))
        ->toBeInstanceOf(User::class);
});

test('without the switch a closed registration still refuses', function () {
    einstellung('registration_enabled', '0');
    einstellung('sso_auto_provision', '0');

    expect(anmelden(sozialerNutzer('neu@example.com')))
        ->not->toBeInstanceOf(User::class);
});

// -----------------------------------------------------------------------
// Bestehende Konten
// -----------------------------------------------------------------------

test('an existing account signs in even when registration is closed', function () {
    einstellung('registration_enabled', '0');
    $vorhanden = User::factory()->create(['email' => 'da@example.com']);

    expect(anmelden(sozialerNutzer('da@example.com'))->id)->toBe($vorhanden->id);
});

test('a deactivated account is refused', function () {
    $gesperrt = User::factory()->inactive()->create(['email' => 'weg@example.com']);

    expect(anmelden(sozialerNutzer('weg@example.com')))
        ->not->toBeInstanceOf(User::class);

    expect($gesperrt->fresh()->active)->toBeFalsy();
});

test('a provider is attached to an account that had none', function () {
    $vorhanden = User::factory()->create([
        'email' => 'passwort@example.com',
        'provider' => null,
        'provider_id' => null,
    ]);

    anmelden(sozialerNutzer('passwort@example.com'));

    expect($vorhanden->fresh()->provider)->toBe('google');
});

// -----------------------------------------------------------------------
// Erster Zugang ueber SSO
// -----------------------------------------------------------------------

test('with SSO_BOOTSTRAP_ADMIN the first person becomes an administrator', function () {
    config(['pondshare.sso_bootstrap_admin' => true]);
    einstellung('registration_enabled', '0'); // gilt hier ausdruecklich nicht

    expect(User::count())->toBe(0);

    $erste = anmelden(sozialerNutzer('erste@example.com'));

    expect($erste)->toBeInstanceOf(User::class);
    expect($erste->role_id)->toBe(Role::where('name', 'admin')->value('id'));
});

test('everyone after the first gets the ordinary role', function () {
    config(['pondshare.sso_bootstrap_admin' => true]);
    einstellung('registration_enabled', '1');
    einstellung('restrict_registration_to_domains', '0');

    anmelden(sozialerNutzer('erste@example.com'));
    $zweite = anmelden(sozialerNutzer('zweite@example.com'));

    expect($zweite->role_id)->toBe(Role::where('name', 'default_user')->value('id'));
});

test('without the switch nobody becomes an administrator by signing in', function () {
    config(['pondshare.sso_bootstrap_admin' => false]);
    einstellung('registration_enabled', '1');
    einstellung('restrict_registration_to_domains', '0');

    expect(anmelden(sozialerNutzer('erste@example.com'))->role_id)
        ->toBe(Role::where('name', 'default_user')->value('id'));
});

// -----------------------------------------------------------------------
// Der Knopf auf der Anmeldeseite
// -----------------------------------------------------------------------

test('the google button appears only with credentials', function () {
    config(['services.google.client_id' => null]);

    expect($this->get(route('login'))->viewData('page')['props']['socialProviders']['google'])
        ->toBeFalse();

    config([
        'services.google.client_id' => 'id',
        'services.google.client_secret' => 'secret',
        'services.google.redirect' => 'https://example.com/auth/google/callback',
    ]);

    expect($this->get(route('login'))->viewData('page')['props']['socialProviders']['google'])
        ->toBeTrue();
});

test('without credentials the google routes are not there', function () {
    config(['services.google.client_id' => null]);

    $this->get('/auth/google/redirect')->assertNotFound();
    $this->get('/auth/google/callback')->assertNotFound();
});

// -----------------------------------------------------------------------
// Die Absage muss ankommen
// -----------------------------------------------------------------------

// Bis Dezember 2026 landete jede abgelehnte SSO-Anmeldung wortlos wieder
// auf dem Login: Die Begruendung kommt unter dem Namen des Anbieters
// zurueck, die Seite zeigte aber nur `email` und `password` an. Man sah
// nur, dass nichts passiert.
test('a refused sign-in says why on the login page', function () {
    config([
        'services.google.client_id' => 'id',
        'services.google.client_secret' => 'secret',
        'services.google.redirect' => 'https://example.com/auth/google/callback',
    ]);
    einstellung('registration_enabled', '0');

    $treiber = Mockery::mock();
    $treiber->shouldReceive('user')->andReturn(sozialerNutzer('neu@example.com'));
    Socialite::shouldReceive('driver')->with('google')->andReturn($treiber);

    $antwort = $this->get('/auth/google/callback');
    $antwort->assertRedirect('/login');

    $props = $this->followRedirects($antwort)->viewData('page')['props'];

    // Inertia reicht `errors` als Objekt durch, nicht als Feld.
    expect($props['errors']->google)
        ->toBe(__('auth.social_registration_closed'));
});
