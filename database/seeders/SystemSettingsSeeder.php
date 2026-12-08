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
            // default_quota_bytes is deliberately NOT seeded.
            //
            // A value set here would beat DEFAULT_USER_QUOTA_GB from the
            // environment, so a fresh installation would silently ignore
            // the setting from the stack. Leaving it empty means the
            // environment decides until an admin changes it explicitly.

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
            // Off, so nothing changes on existing installations.
            [
                'key' => 'sso_auto_provision',
                'value' => '0',
            ],
            [
                'key' => 'require_expiry_for_links',
                'value' => '0',
            ],

            // Virus scanning lives under clamav_* in the managed settings
            // catalogue.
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
