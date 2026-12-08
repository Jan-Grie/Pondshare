<?php

// The root shows no landing page but redirects: to the dashboard when
// signed in, to the sign-in page otherwise.
test('the root redirects guests to the login page', function () {
    $this->get('/')->assertRedirect(route('login'));
});

test('the root redirects signed-in users to the dashboard', function () {
    $this->actingAs(App\Models\User::factory()->create())
        ->get('/')
        ->assertRedirect(route('dashboard'));
});
