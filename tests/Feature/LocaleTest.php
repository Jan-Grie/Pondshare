<?php

use App\Models\Link;
use App\Models\User;
use App\Services\ManagedSettings;

/**
 * Who gets which language?
 *
 * Three sources in a fixed order, and the middle one is the tricky part:
 * with *no* match at all, Symfony's getPreferredLanguage() returns the
 * first language passed in rather than null, so every rejection would look
 * like a hit.
 */
function sprache(): string
{
    return app()->getLocale();
}

test('a signed-in person gets their own setting', function () {
    $nutzer = User::factory()->create(['locale' => 'fr']);

    $this->actingAs($nutzer)->get(route('dashboard'));

    expect(sprache())->toBe('fr');
});

// Whoever arrives through a share link has no account.
test('a visitor gets the language of their browser', function () {
    $link = Link::factory()->create();

    $this->withHeaders(['Accept-Language' => 'fr-FR,fr;q=0.9,en;q=0.8'])
        ->get(route('shares.show', $link->token));

    expect(sprache())->toBe('fr');
});

// de-AT is no entry of its own in supported_locales but should count.
test('a regional variant counts for its base language', function () {
    $link = Link::factory()->create();

    $this->withHeaders(['Accept-Language' => 'de-AT,de;q=0.9'])
        ->get(route('shares.show', $link->token));

    expect(sprache())->toBe('de');
});

// The house setting has to win over the first entry in supported_locales.
test('an unknown browser language falls back to the house setting', function () {
    app(ManagedSettings::class)->speichern('locale', ['default_locale' => 'nl']);
    app(ManagedSettings::class)->anwenden();

    $link = Link::factory()->create();

    $this->withHeaders(['Accept-Language' => 'es-ES,es;q=0.9'])
        ->get(route('shares.show', $link->token));

    expect(sprache())->toBe('nl');
});

test('an account beats the browser', function () {
    $nutzer = User::factory()->create(['locale' => 'de']);

    $this->actingAs($nutzer)
        ->withHeaders(['Accept-Language' => 'fr-FR,fr;q=0.9'])
        ->get(route('dashboard'));

    expect(sprache())->toBe('de');
});

// Guests have no account, so the page itself has to carry the language.
test('the page tells the browser which language the server chose', function () {
    $link = Link::factory()->create();

    $props = $this->withHeaders(['Accept-Language' => 'fr-FR,fr;q=0.9'])
        ->get(route('shares.show', $link->token))
        ->viewData('page')['props'];

    expect($props['locale'])->toBe('fr');
    expect($props['auth']['user'] ?? null)->toBeNull();
});
