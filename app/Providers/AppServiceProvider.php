<?php

namespace App\Providers;

use Illuminate\Foundation\Console\ServeCommand;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Facades\Event;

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
     * `php artisan serve` die PHP-Konfiguration sehen lassen.
     *
     * ServeCommand reicht nur eine Whitelist von Umgebungsvariablen an den
     * Server-Subprozess weiter; alles andere wird aktiv entfernt. Darunter
     * auch PHP_INI_SCAN_DIR, über das Herd Lite (und andere Installationen)
     * den Pfad zu zusätzlichen ini-Dateien setzt.
     *
     * Folge ohne diesen Eintrag: Der Entwicklungsserver fällt auf die
     * einkompilierte Standardkonfiguration zurück und sieht zum Beispiel
     * upload_max_filesize = 2M, während die CLI 5G meldet. Uploads scheitern
     * dann mit einer Meldung, die auf ein Limit zeigt, das in keiner
     * sichtbaren ini-Datei steht.
     *
     * Laravels Liste kennt HERD_PHP_81…84_INI_SCAN_DIR, aber weder die
     * allgemeine Variable noch PHP 8.5.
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
        // Erzwungenes HTTPS richtet sich nach APP_URL, nicht nach der
        // Umgebung.
        //
        // Vorher hing es an APP_ENV=production — und damit bekam jede
        // Installation ohne TLS sämtliche Links auf https:// umgeschrieben.
        // Genau das trifft den Normalfall: Wer den Docker-Stack aufsetzt,
        // ruft ihn zuerst über die nackte Server-Adresse auf, bevor der
        // Reverse Proxy steht. Die Anwendung war dann schlicht nicht
        // bedienbar.
        //
        // APP_URL weiss es besser: Dort steht, unter welcher Adresse die
        // Installation erreichbar sein soll.
        if (str_starts_with((string) config('app.url'), 'https://')) {
            URL::forceScheme('https');
        }
        Event::listen(function (\SocialiteProviders\Manager\SocialiteWasCalled $event) {
            $event->extendSocialite('azure', \SocialiteProviders\Azure\Provider::class);
        });
     
    }
}
