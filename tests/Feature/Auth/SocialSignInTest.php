<?php

use App\Http\Controllers\Auth\SocialAuthController;
use App\Models\AllowedEmailDomain;
use App\Models\Role;
use App\Models\User;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as SocialiteUser;

/**
 * Who may sign in through Google or Microsoft?
 *
 * Google is not a closed tenant: without rules every account in the world
 * could sign in. The rules live in findOrCreate, and Azure runs through
 * the same path.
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

/** Calls the protected method without a real OAuth round trip. */
function anmelden(SocialiteUser $nutzer, string $provider = 'google'): mixed
{
    $c = new SocialAuthController;
    $m = new ReflectionMethod($c, 'findOrCreate');
    $m->setAccessible(true);

    return $m->invoke($c, $nutzer, $provider, 'Fallback');
}

// -----------------------------------------------------------------------
// New accounts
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

// The same rule has to hold for Azure.
test('the same rules apply to microsoft', function () {
    einstellung('registration_enabled', '0');

    expect(anmelden(sozialerNutzer('neu@example.com'), 'azure'))
        ->not->toBeInstanceOf(User::class);
});

// -----------------------------------------------------------------------
// SSO may create accounts without opening registration
// -----------------------------------------------------------------------

// "Registration off" means nobody creates an account with a password.
// An identity provider, however, is not the open internet, so these are
// two switches.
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

// The switch separates two questions, it does not override the third.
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
// Existing accounts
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
// First access through SSO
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
// The button on the sign-in page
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
// The refusal has to arrive
// -----------------------------------------------------------------------

// The reason comes back under the name of the provider, while the sign-in
// page only displayed `email` and `password` — a refused sign-in then
// looked like nothing happening at all.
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

    // Inertia passes `errors` through as an object, not as an array.
    expect($props['errors']->google)
        ->toBe(__('auth.social_registration_closed'));
});
