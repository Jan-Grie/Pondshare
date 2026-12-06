<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class SystemSettingsSeeder extends Seeder
{
    public function run(): void
    {
        $settings = [
            [
                'key' => 'app_name',
                'value' => 'Pondshare', // Default Value
            ],
            [
                'key' => 'app_logo',
                'value' => 'default', // Default Value
            ],
            [
                'key' => 'force_password_for_all_links',
                'value' => '1',
            ],
            [
                'key' => 'link_password_min_length',
                'value' => '8',
            ],
            [
                'key' => 'default_link_expiration_days',
                'value' => '30',
            ],
            [
                'key' => 'max_links_expiration_days',
                'value' => '360',
            ],
            // default_quota_bytes wird bewusst NICHT vorbelegt.
            //
            // Ein hier gesetzter Wert hätte Vorrang vor
            // DEFAULT_USER_QUOTA_GB aus der Umgebung — eine frische
            // Installation würde die Einstellung aus dem Portainer-Stack
            // also stillschweigend ignorieren. Leer lassen heisst: die
            // Umgebung bestimmt, bis ein Admin es ausdrücklich ändert.

            [
                'key' => 'quota_email_warning_threshold',
                'value' => '80',
            ],
            [
                'key' => 'registration_enabled',
                'value' => '0',
            ],
            [
                'key' => 'restrict_registration_to_domains',
                'value' => '1',
            ],
            // Aus, damit sich an bestehenden Installationen nichts aendert:
            // Wer den Schalter nicht kennt, bekommt das bisherige Verhalten.
            [
                'key' => 'sso_auto_provision',
                'value' => '0',
            ],
            [
                'key' => 'require_expiry_for_links',
                'value' => '0',
            ],

            // Hier standen virus_scan.enabled und virus_scan.action.
            //
            // Beide hat nie jemand gelesen — der Code fragt durchgehend
            // config('clamav.enabled'). Zwei Zeilen, die aussehen, als
            // taeten sie etwas, sind schlimmer als keine. Die
            // Virenpruefung liegt jetzt unter clamav_* im Verzeichnis
            // der verwalteten Einstellungen.
        ];

        foreach ($settings as $setting) {
            DB::table('settings')->insertOrIgnore([
                'key' => $setting['key'],
                'value' => $setting['value'],
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }
}
