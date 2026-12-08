<?php

namespace App\Providers;

use App\Services\ManagedSettings;
use Illuminate\Support\ServiceProvider;

/**
 * Pushes the settings maintained in the database into the configuration
 * before anybody reads them.
 *
 * Laravel and every package then carry on unchanged: the mailer still asks
 * for config('mail.mailers.smtp.host') and does not notice where the value
 * comes from.
 *
 * In boot() and not in register(): what happens in register() ends up in
 * the cached configuration (`config:cache`) and would be frozen until the
 * next restart. boot() runs on every request, and likewise in the queue
 * worker and the Reverb process, which need the same settings.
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

        $this->rueckkehradressenAbleiten();
    }

    /**
     * Derives the callback address of the providers from APP_URL.
     *
     * It has to point exactly at <APP_URL>/auth/<provider>/callback, and
     * Google and Microsoft answer any deviation with
     * `redirect_uri_mismatch` — a message that never reaches the
     * application but stays with the provider.
     *
     * An explicitly set value wins: behind some reverse proxies the public
     * address differs.
     */
    private function rueckkehradressenAbleiten(): void
    {
        foreach (['google', 'azure'] as $anbieter) {
            if (filled(config("services.{$anbieter}.redirect"))) {
                continue;
            }

            config([
                "services.{$anbieter}.redirect" => rtrim((string) config('app.url'), '/')
                    ."/auth/{$anbieter}/callback",
            ]);
        }
    }
}
