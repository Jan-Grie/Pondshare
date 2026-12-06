<?php

namespace App\Providers;

use App\Services\ManagedSettings;
use Illuminate\Support\ServiceProvider;

/**
 * Schiebt die in der Datenbank gepflegten Einstellungen in die
 * Konfiguration, bevor irgendjemand sie liest.
 *
 * Dadurch arbeiten Laravel und alle Pakete unverändert weiter: Der
 * Mailversand fragt nach wie vor config('mail.mailers.smtp.host') und
 * merkt nicht, woher der Wert stammt.
 *
 * Bewusst in boot() und nicht in register(): Was in register() geschieht,
 * landet in der zwischengespeicherten Konfiguration (`config:cache`) und
 * wäre bis zum nächsten Neustart eingefroren. boot() läuft bei jeder
 * Anfrage — und ebenso im Queue-Worker und im Reverb-Prozess, die ihre
 * Mail- und Scannereinstellungen genauso brauchen.
 */
class ManagedSettingsServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(ManagedSettings::class);
    }

    public function boot(): void
    {
        $this->app->make(ManagedSettings::class)->anwenden();
    }
}
