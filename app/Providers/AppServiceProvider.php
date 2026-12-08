<?php

namespace App\Providers;

use Illuminate\Foundation\Console\ServeCommand;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->allowPhpIniScanDirDuringServe();
    }

    /**
     * Lets `php artisan serve` see the PHP configuration.
     *
     * ServeCommand only passes a whitelist of environment variables on to
     * the server subprocess and actively removes everything else, among it
     * PHP_INI_SCAN_DIR, which Herd Lite and other installations use to
     * point at additional ini files.
     *
     * Without this entry the development server falls back to the compiled
     * default configuration and sees upload_max_filesize = 2M while the
     * CLI reports 5G. Uploads then fail with a message pointing at a limit
     * that is in no visible ini file.
     */
    private function allowPhpIniScanDirDuringServe(): void
    {
        if (! class_exists(ServeCommand::class)) {
            return;
        }

        foreach (['PHP_INI_SCAN_DIR', 'HERD_PHP_85_INI_SCAN_DIR'] as $variable) {
            if (! in_array($variable, ServeCommand::$passthroughVariables, true)) {
                ServeCommand::$passthroughVariables[] = $variable;
            }
        }
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Forced HTTPS follows APP_URL, not the environment.
        //
        // Tied to APP_ENV=production, every installation without TLS had
        // all its links rewritten to https://. That hits the normal case:
        // whoever sets up the Docker stack calls it through the bare server
        // address first, before the reverse proxy exists.
        if (str_starts_with((string) config('app.url'), 'https://')) {
            URL::forceScheme('https');
        }
        Event::listen(function (\SocialiteProviders\Manager\SocialiteWasCalled $event) {
            $event->extendSocialite('azure', \SocialiteProviders\Azure\Provider::class);
        });

    }
}
