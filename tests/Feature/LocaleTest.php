<?php

use App\Models\Link;
use App\Models\User;
use App\Services\ManagedSettings;

/**
 * Welche Sprache bekommt wer?
 *
 * Drei Quellen in fester Reihenfolge, und die mittlere ist die heikle:
 * Symfonys getPreferredLanguage() liefert bei *keiner* Uebereinstimmung
 * nicht null, sondern die erste uebergebene Sprache. Jede Absage saehe
 * damit wie ein Treffer aus.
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

// Wer ueber einen Freigabe-Link kommt, hat kein Konto.
test('a visitor gets the language of their browser', function () {
    $link = Link::factory()->create();

    $this->withHeaders(['Accept-Language' => 'fr-FR,fr;q=0.9,en;q=0.8'])
        ->get(route('shares.show', $link->token));

    expect(sprache())->toBe('fr');
});

// de-AT ist kein eigener Eintrag in supported_locales, soll aber zaehlen.
test('a regional variant counts for its base language', function () {
    $link = Link::factory()->create();

    $this->withHeaders(['Accept-Language' => 'de-AT,de;q=0.9'])
        ->get(route('shares.show', $link->token));

    expect(sprache())->toBe('de');
});

// Der eigentliche Fund: Vorher kam hier Englisch heraus, weil es in
// supported_locales an erster Stelle steht — nicht die Hauseinstellung.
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

// Die Oberflaeche las die Sprache aus auth.user.locale. Gaeste haben kein
// Konto — sie bekamen deshalb immer Englisch, egal was ihr Browser sagte.
test('the page tells the browser which language the server chose', function () {
    $link = Link::factory()->create();

    $props = $this->withHeaders(['Accept-Language' => 'fr-FR,fr;q=0.9'])
        ->get(route('shares.show', $link->token))
        ->viewData('page')['props'];

    expect($props['locale'])->toBe('fr');
    expect($props['auth']['user'] ?? null)->toBeNull();
});
