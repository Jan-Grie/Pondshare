<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Application Name
    |--------------------------------------------------------------------------
    |
    | This value is the name of your application, which will be used when the
    | framework needs to place the application's name in a notification or
    | other UI elements where an application name needs to be displayed.
    |
    */

    // Rueckfallwert bewusst "Pondshare" statt des Laravel-Standards: Das
    // Image liefert keine .env mit, und wo APP_NAME im Stack fehlt, stand
    // sonst ueberall "Laravel" — im Seitentitel, in Mails, im Browser-Tab.
    // Den Namen im laufenden Betrieb aendert man ueber die Einstellungen,
    // die haben Vorrang (SystemSetting::appName).
    'name' => env('APP_NAME', 'Pondshare'),

    /*
    |--------------------------------------------------------------------------
    | Fassung dieser Installation
    |--------------------------------------------------------------------------
    |
    | Der Veröffentlichungslauf legt beides beim Bauen als Umgebungsvariable
    | ins Image; die Systemverwaltung zeigt es an.
    |
    | Bewusst hier und nicht per env() im Controller: Der Entrypoint ruft
    | `config:cache` auf, und danach gibt env() ausserhalb der
    | Konfigurationsdateien nur noch null zurück. Die Fassung stünde dort
    | also für immer auf "unbekannt".
    |
    */

    'version' => env('APP_VERSION'),

    'commit' => env('APP_COMMIT'),

    /*
    |--------------------------------------------------------------------------
    | Application Environment
    |--------------------------------------------------------------------------
    |
    | This value determines the "environment" your application is currently
    | running in. This may determine how you prefer to configure various
    | services the application utilizes. Set this in your ".env" file.
    |
    */

    'env' => env('APP_ENV', 'production'),

    /*
    |--------------------------------------------------------------------------
    | Application Debug Mode
    |--------------------------------------------------------------------------
    |
    | When your application is in debug mode, detailed error messages with
    | stack traces will be shown on every error that occurs within your
    | application. If disabled, a simple generic error page is shown.
    |
    */

    'debug' => (bool) env('APP_DEBUG', false),

    /*
    |--------------------------------------------------------------------------
    | Application URL
    |--------------------------------------------------------------------------
    |
    | This URL is used by the console to properly generate URLs when using
    | the Artisan command line tool. You should set this to the root of
    | the application so that it's available within Artisan commands.
    |
    */

    'url' => env('APP_URL', 'http://localhost'),

    /*
    |--------------------------------------------------------------------------
    | Application Timezone
    |--------------------------------------------------------------------------
    |
    | Here you may specify the default timezone for your application, which
    | will be used by the PHP date and date-time functions. The timezone
    | is set to "UTC" by default as it is suitable for most use cases.
    |
    */

    'timezone' => 'UTC',

    /*
    |--------------------------------------------------------------------------
    | Application Locale Configuration
    |--------------------------------------------------------------------------
    |
    | The application locale determines the default locale that will be used
    | by Laravel's translation / localization methods. This option can be
    | set to any locale for which you plan to have translation strings.
    |
    */

    'locale' => env('APP_LOCALE', 'en'),

    /*
    | Sprachen, die die Anwendung ausliefert. Massgeblich fuer die
    | Middleware SetLocale und fuer die Auswahl im Profil. Eine Sprache
    | gehoert erst hier hinein, wenn lang/<code>/ und die JSON-Dateien
    | unter resources/js/i18n/resources/<code>/ vollstaendig sind.
    */
    'supported_locales' => ['en', 'de', 'nl', 'fr'],

    'fallback_locale' => env('APP_FALLBACK_LOCALE', 'en'),

    'faker_locale' => env('APP_FAKER_LOCALE', 'en_US'),

    /*
    |--------------------------------------------------------------------------
    | Encryption Key
    |--------------------------------------------------------------------------
    |
    | This key is utilized by Laravel's encryption services and should be set
    | to a random, 32 character string to ensure that all encrypted values
    | are secure. You should do this prior to deploying the application.
    |
    */

    'cipher' => 'AES-256-CBC',

    'key' => env('APP_KEY'),

    'previous_keys' => [
        ...array_filter(
            explode(',', (string) env('APP_PREVIOUS_KEYS', ''))
        ),
    ],

    /*
    |--------------------------------------------------------------------------
    | Maintenance Mode Driver
    |--------------------------------------------------------------------------
    |
    | These configuration options determine the driver used to determine and
    | manage Laravel's "maintenance mode" status. The "cache" driver will
    | allow maintenance mode to be controlled across multiple machines.
    |
    | Supported drivers: "file", "cache"
    |
    */

    'maintenance' => [
        'driver' => env('APP_MAINTENANCE_DRIVER', 'file'),
        'store' => env('APP_MAINTENANCE_STORE', 'database'),
    ],

];
