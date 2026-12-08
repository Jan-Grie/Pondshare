<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
// use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call([
            RolesSeeder::class,
            SystemSettingsSeeder::class,
        ]);

        // First access, as long as there is no user at all. Without it
        // there would be no way into a fresh installation.
        //
        // An installation run through Google or Microsoft does not want
        // that account: the setup then creates no admin, and the first
        // sign-in through SSO gets the role (see SocialAuthController).
        if (config('pondshare.sso_bootstrap_admin')) {
            $this->command?->info(
                'SSO_BOOTSTRAP_ADMIN is set — no admin created. '
                .'The first sign-in through Google or Microsoft becomes administrator.'
            );

            return;
        }

        if (User::count() === 0) {
            // By name rather than a fixed 1: the order of the role ids is
            // nothing to rely on.
            $adminRoleId = Role::where('name', 'admin')->value('id');

            // Without ADMIN_PASSWORD, generate a random one and print it
            // once.
            $gesetztesPasswort = env('ADMIN_PASSWORD');
            $passwort = $gesetztesPasswort ?: Str::password(20);

            User::create([
                'name' => 'Admin',
                'email' => env('ADMIN_EMAIL', 'admin@admin'),
                'password' => $passwort,
                'email_verified_at' => now(),
                'locale' => 'en',
                'active' => true,
                'must_change_password' => true,
                'role_id' => $adminRoleId,
                'quota_bytes' => \App\Models\SystemSetting::defaultQuotaBytes(),
            ]);

            if (! $gesetztesPasswort) {
                // Only visible here, in the log of the setup run. It is
                // stored nowhere, and has to be changed on the first
                // sign-in anyway.
                $this->command?->warn(str_repeat('=', 64));
                $this->command?->warn('First account created. Password visible only now:');
                $this->command?->warn('  Email:    '.env('ADMIN_EMAIL', 'admin@admin'));
                $this->command?->warn('  Password: '.$passwort);
                $this->command?->warn('Set ADMIN_PASSWORD to choose one yourself.');
                $this->command?->warn(str_repeat('=', 64));
            }
        }
    }
}
