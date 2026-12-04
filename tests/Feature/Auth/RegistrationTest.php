<?php

use App\Models\User;

test('registration screen can be rendered', function () {
    $response = $this->get(route('register'));

    $response->assertStatus(200);
});

test('new users can register when registration is open', function () {
    einstellung('registration_enabled', '1');
    // Die Vorgabe schraenkt zusaetzlich auf eingetragene Domains ein, und
    // eingetragen ist zunaechst keine.
    einstellung('restrict_registration_to_domains', '0');

    $response = $this->post(route('register.store'), [
        'name' => 'Test User',
        'email' => 'test@example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('dashboard', absolute: false));
});

// Vorgabe ist "zu". Vorher ging der Test davon aus, dass sich jeder
// anmelden darf — das stimmt seit den Rahmeneinstellungen nicht mehr.
test('registration is refused while it is switched off', function () {
    // CreateNewUser bricht mit 404 ab, nicht mit einem Validierungsfehler:
    // wer nicht eingeladen ist, soll nicht einmal erfahren, dass es den
    // Weg gibt.
    $this->post(route('register.store'), [
        'name' => 'Test User',
        'email' => 'test@example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
    ])->assertNotFound();

    $this->assertGuest();
    expect(User::where('email', 'test@example.com')->exists())->toBeFalse();
});
