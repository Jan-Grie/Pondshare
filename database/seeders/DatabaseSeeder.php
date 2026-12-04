<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
// use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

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

        // Erster Zugang, solange es ueberhaupt keinen Nutzer gibt. Sonst
        // kaeme man in eine frische Installation gar nicht hinein.
        //
        // Zugangsdaten ueber die Umgebung setzbar. Die Vorgabe admin@admin
        // mit dem Passwort "admin" ist bequem, aber nur vertretbar, weil
        // must_change_password gesetzt ist und die Middleware
        // EnsurePasswordIsChanged jeden anderen Aufruf umleitet. Wer die
        // Installation oeffentlich erreichbar macht, sollte ADMIN_PASSWORD
        // trotzdem setzen: Zwischen erstem Start und erster Anmeldung steht
        // der Zugang sonst jedem offen, der die Adresse kennt.
        if (User::count() === 0) {
            // Ueber den Namen statt ueber eine feste 1: Die Reihenfolge der
            // Rollen-IDs ist nichts, worauf man sich verlassen sollte.
            $adminRoleId = Role::where('name', 'admin')->value('id');

            User::create([
                'name'                  => 'Admin',
                'email'                 => env('ADMIN_EMAIL', 'admin@admin'),
                'password'              => env('ADMIN_PASSWORD', 'admin'),
                'email_verified_at'     => now(),
                'locale'                => 'en',
                'active'                => true,
                'must_change_password'  => true,
                'role_id'               => $adminRoleId,
                'quota_bytes'           => \App\Models\SystemSetting::defaultQuotaBytes(),
            ]);
        }
    }
}
