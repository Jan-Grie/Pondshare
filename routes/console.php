<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schedule;
use App\Jobs\UpdateClamavSignatureCache;


Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

/**
 * Herzschlag des Zeitplaners.
 *
 * Läuft `schedule:work` nicht, hört alles hier Eingetragene lautlos auf:
 * Der Papierkorb wird nicht mehr geleert, misslungene Virenprüfungen nicht
 * wiederholt, der Signaturstand nicht mehr nachgefragt. Nichts davon
 * schlägt fehl — es passiert einfach nichts mehr, und niemand merkt es.
 *
 * Deshalb hinterlässt der Zeitplaner jede Minute eine Spur. Die
 * Systemverwaltung zeigt sie an und kann so sagen, ob er überhaupt läuft.
 */
Schedule::call(function () {
    Cache::put('system.scheduler_heartbeat', now()->toISOString(), now()->addDay());
})->everyMinute()->name('scheduler-heartbeat');

if (config('clamav.enabled')) {
    Schedule::command('clamav:rescan-failed')
        ->hourly()
        ->withoutOverlapping()
        ->onOneServer();

    Schedule::job(new UpdateClamavSignatureCache)
        ->everySixHours()
        ->withoutOverlapping();
}

Schedule::command('bin:purge')
    ->daily()
    ->withoutOverlapping()
    ->onOneServer();

// Abgebrochene stückweise Uploads hinterlassen Teildateien unter
// storage/app/chunks. Stündlich aufräumen — die Sitzungen laufen nach
// 24 Stunden Untätigkeit ab, der Lauf selbst ist billig.
Schedule::command('uploads:prune')
    ->hourly()
    ->withoutOverlapping()
    ->onOneServer();