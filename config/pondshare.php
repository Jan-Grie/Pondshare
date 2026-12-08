<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Default storage quota
    |--------------------------------------------------------------------------
    |
    | Value in gigabytes that a newly created user receives.
    |
    |   0  = unlimited
    |   50 = 50 GB per user
    |
    | Set through the environment so a stack can be preconfigured without
    | touching the application.
    |
    | A quota set per user wins. Unlimited is stored as NULL in the
    | database, not as 0 — 0 means "nothing allowed" there.
    |
    */

    /*
    |--------------------------------------------------------------------------
    | May users delete their own account?
    |--------------------------------------------------------------------------
    |
    | With this set to false, the "delete account" section disappears from
    | the settings and the route rejects the attempt. Deleting is then left
    | to the user management.
    |
    | Meant for installations where the account belongs to the organisation
    | rather than to the user.
    |
    */

    'allow_account_deletion' => filter_var(
        env('ALLOW_ACCOUNT_DELETION', true),
        FILTER_VALIDATE_BOOLEAN
    ),

    /*
    |--------------------------------------------------------------------------
    | Bootstrap the first access through SSO
    |--------------------------------------------------------------------------
    |
    | Normally the setup creates an admin with a password so there is a way
    | in at all. An installation run purely through Google or Microsoft does
    | not want that account.
    |
    | With this set to true the seeder creates no admin. Instead the first
    | person signing in through SSO becomes administrator, but only while
    | there is no user at all; everybody after that gets the normal role.
    |
    | That window is open to anybody who knows the address, just like the
    | preset admin with a password. It becomes safe once sign-in is
    | restricted to allowed domains.
    |
    */

    'sso_bootstrap_admin' => filter_var(
        env('SSO_BOOTSTRAP_ADMIN', false),
        FILTER_VALIDATE_BOOLEAN
    ),

    /**
     * Language for new accounts and for visitors without an account.
     *
     * Not `app.locale`: the SetLocale middleware overwrites that key on
     * every request with the language of the person asking, so a value
     * stored there would never apply.
     */
    'default_locale' => env('APP_LOCALE', 'en'),

    'default_user_quota_gb' => (int) env('DEFAULT_USER_QUOTA_GB', 0),

    /** The same value in bytes, or null for unlimited. */
    'default_user_quota_bytes' => ((int) env('DEFAULT_USER_QUOTA_GB', 0)) > 0
        ? ((int) env('DEFAULT_USER_QUOTA_GB', 0)) * 1024 ** 3
        : null,

    /*
    |--------------------------------------------------------------------------
    | Where files are stored
    |--------------------------------------------------------------------------
    |
    | The default is the local disk in the storage volume.
    |
    | NOTE: switching to 's3' is not enough today. Nine places need a real
    | file path — assembling the upload chunks, creating ZIPs and the virus
    | scan. For S3 those files would have to be downloaded first. The
    | switch is prepared here, the implementation is not.
    |
    */

    'files_disk' => env('PONDSHARE_FILES_DISK', 'local'),

    /*
    |--------------------------------------------------------------------------
    | Virus scanning
    |--------------------------------------------------------------------------
    |
    | The settings live in config/clamav.php.
    |
    | On the behaviour without a scanner: with CLAMAV_ENABLED unset, files
    | end up as "skipped" rather than "failed". The difference is not
    | cosmetic — "failed" reports a defect in the interface although only a
    | scanner is missing. If one is added later,
    | `php artisan clamav:rescan-failed` catches up on the skipped files.
    |
    */

    /*
    |--------------------------------------------------------------------------
    | Update check
    |--------------------------------------------------------------------------
    |
    | The system page compares APP_VERSION against the latest release on
    | GitHub. The answer is cached, and the request is only made for
    | administrators looking at that page. Set UPDATE_CHECK_ENABLED=false to
    | keep the installation from talking to github.com at all.
    |
    */

    'update_check' => [

        'enabled' => filter_var(
            env('UPDATE_CHECK_ENABLED', true),
            FILTER_VALIDATE_BOOLEAN
        ),

        'api_url' => env(
            'UPDATE_CHECK_API_URL',
            'https://api.github.com/repos/Jan-Grie/Pondshare/releases/latest'
        ),

        'tags_url' => env(
            'UPDATE_CHECK_TAGS_URL',
            'https://api.github.com/repos/Jan-Grie/Pondshare/tags'
        ),

        'releases_url' => env(
            'UPDATE_CHECK_RELEASES_URL',
            'https://github.com/Jan-Grie/Pondshare/releases'
        ),

    ],

];
