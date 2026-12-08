<?php

/*
|--------------------------------------------------------------------------
| Test Case
|--------------------------------------------------------------------------
|
| The closure you provide to your test functions is always bound to a specific PHPUnit test
| case class. By default, that class is "PHPUnit\Framework\TestCase". Of course, you may
| need to change it using the "pest()" function to bind a different classes or traits.
|
*/

pest()->extend(Tests\TestCase::class)
    ->use(Illuminate\Foundation\Testing\RefreshDatabase::class)
    // Roles and system settings belong to the ground state: the entrypoint
    // runs both seeders on every start. Without them the tests would run
    // against a database that never exists in production — and an account
    // without role_id would already fail on creation.
    ->beforeEach(function () {
        $this->seed([
            Database\Seeders\RolesSeeder::class,
            Database\Seeders\SystemSettingsSeeder::class,
        ]);
    })
    ->in('Feature');

/*
|--------------------------------------------------------------------------
| Expectations
|--------------------------------------------------------------------------
|
| When you're writing tests, you often need to check that values meet certain conditions. The
| "expect()" function gives you access to a set of "expectations" methods that you can use
| to assert different things. Of course, you may extend the Expectation API at any time.
|
*/

expect()->extend('toBeOne', function () {
    return $this->toBe(1);
});

/*
|--------------------------------------------------------------------------
| Functions
|--------------------------------------------------------------------------
|
| While Pest is very powerful out-of-the-box, you may have some testing code specific to your
| project that you don't want to repeat in every file. Here you can also expose helpers as
| global functions to help you to reduce the number of lines of code in your test files.
|
*/

function something()
{
    // ..
}

/*
|--------------------------------------------------------------------------
| Helpers
|--------------------------------------------------------------------------
*/

/**
 * Sets a system setting.
 *
 * SystemSetting::setValue is protected and should stay that way, so the
 * tests write into the table directly, just as the seeder does.
 */
function einstellung(string $schluessel, string $wert): void
{
    Illuminate\Support\Facades\DB::table('settings')->updateOrInsert(
        ['key' => $schluessel],
        ['value' => $wert, 'updated_at' => now(), 'created_at' => now()],
    );
}
