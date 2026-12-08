<?php

use App\Models\Link;
use App\Models\Role;
use App\Models\SystemSetting;
use App\Models\User;

/**
 * Appearance of the installation.
 *
 * The company name is the only branding value that reaches the public link
 * pages on its own, so it has to travel through the shared props.
 */
function administrator(): User
{
    return User::factory()->create([
        'role_id' => Role::where('name', 'admin')->value('id'),
    ]);
}

test('the company name is stored and handed back', function () {
    $this->actingAs(administrator())
        ->post(route('system.branding.update'), [
            'app_name' => 'Pondshare',
            'app_company' => 'Blickpuls',
        ])
        ->assertRedirect();

    expect(SystemSetting::appCompany())->toBe('Blickpuls');
});

test('an empty company name clears the setting', function () {
    einstellung('app_company', 'Blickpuls');

    $this->actingAs(administrator())
        ->post(route('system.branding.update'), [
            'app_name' => 'Pondshare',
            'app_company' => '',
        ]);

    expect(SystemSetting::appCompany())->toBeNull();
});

test('a share page learns the company name', function () {
    einstellung('app_company', 'Blickpuls');

    $link = Link::factory()->create();

    $props = $this->get(route('shares.show', $link->token))
        ->viewData('page')['props'];

    expect($props['app_company'])->toBe('Blickpuls');
});

test('without a company name the share page gets null', function () {
    $link = Link::factory()->create();

    $props = $this->get(route('shares.show', $link->token))
        ->viewData('page')['props'];

    expect($props['app_company'])->toBeNull();
});
