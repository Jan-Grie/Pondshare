<?php

use App\Models\User;

test('registration screen can be rendered', function () {
    $response = $this->get(route('register'));

    $response->assertStatus(200);
});

test('new users can register when registration is open', function () {
    einstellung('registration_enabled', '1');
    // The default also restricts to listed domains, and none is listed to
    // begin with.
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

// The default is closed.
test('registration is refused while it is switched off', function () {
    // CreateNewUser stops with 404 rather than a validation error: whoever
    // is not invited should not even learn that the path exists.
    $this->post(route('register.store'), [
        'name' => 'Test User',
        'email' => 'test@example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
    ])->assertNotFound();

    $this->assertGuest();
    expect(User::where('email', 'test@example.com')->exists())->toBeFalse();
});
