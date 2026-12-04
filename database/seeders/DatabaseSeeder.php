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

        // Erster Zugang, solange es ueberhaupt keinen Nutzer gibt. Sonst
        // kaeme man in eine frische Installation gar nicht hinein.
        //
        // Wer die Installation ueber Google oder Microsoft betreibt, will
        // diesen Zugang gar nicht: Dann legt die Einrichtung keinen Admin an,
        // und die erste Anmeldung ueber SSO bekommt die Rolle (siehe
        // SocialAuthController).
        if (config('pondshare.sso_bootstrap_admin')) {
            $this->command?->info(
                'SSO_BOOTSTRAP_ADMIN ist gesetzt — kein Admin angelegt. '
                . 'Die erste Anmeldung ueber Google oder Microsoft wird Administrator.'
            );

            return;
        }

        if (User::count() === 0) {
            // Ueber den Namen statt ueber eine feste 1: Die Reihenfolge der
            // Rollen-IDs ist nichts, worauf man sich verlassen sollte.
            $adminRoleId = Role::where('name', 'admin')->value('id');

            // Ohne gesetztes ADMIN_PASSWORD ein zufaelliges erzeugen und
            // einmalig ausgeben.
            //
            // Hier stand bis Dezember 2026 schlicht "admin". Zwischen erstem
            // Start und erster Anmeldung stand der Zugang damit jedem offen,
            // der die Adresse kannte — bei einem bekannten Vorgabewert reicht
            // dafuer kein Zufall, sondern nur Zeitpunkt. must_change_password
            // half da nicht: Wer zuerst da ist, setzt das Passwort.
            $gesetztesPasswort = env('ADMIN_PASSWORD');
            $passwort = $gesetztesPasswort ?: Str::password(20);

            User::create([
                'name'                  => 'Admin',
                'email'                 => env('ADMIN_EMAIL', 'admin@admin'),
                'password'              => $passwort,
                'email_verified_at'     => now(),
                'locale'                => 'en',
                'active'                => true,
                'must_change_password'  => true,
                'role_id'               => $adminRoleId,
                'quota_bytes'           => \App\Models\SystemSetting::defaultQuotaBytes(),
            ]);

            if (! $gesetztesPasswort) {
                // Nur hier zu sehen, im Protokoll des Einrichtungslaufs.
                // Gespeichert wird es nirgends — beim ersten Anmelden muss
                // es ohnehin gewechselt werden.
                $this->command?->warn(str_repeat('=', 64));
                $this->command?->warn('Erster Zugang angelegt. Passwort nur jetzt sichtbar:');
                $this->command?->warn('  E-Mail:   ' . env('ADMIN_EMAIL', 'admin@admin'));
                $this->command?->warn('  Passwort: ' . $passwort);
                $this->command?->warn('Mit ADMIN_PASSWORD laesst sich stattdessen ein eigenes setzen.');
                $this->command?->warn(str_repeat('=', 64));
            }
        }
    }
}
