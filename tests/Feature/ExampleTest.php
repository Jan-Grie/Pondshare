<?php

// Die Wurzel zeigt seit Dezember 2026 keine Startseite mehr, sondern leitet
// weiter: angemeldet ins Dashboard, sonst zur Anmeldung.
test('the root redirects guests to the login page', function () {
    $this->get('/')->assertRedirect(route('login'));
});

test('the root redirects signed-in users to the dashboard', function () {
    $this->actingAs(App\Models\User::factory()->create())
        ->get('/')
        ->assertRedirect(route('dashboard'));
});
