<?php

use App\Jobs\UpdateClamavSignatureCache;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

/**
 * Heartbeat of the scheduler.
 *
 * If `schedule:work` is not running, everything registered here stops
 * quietly: the bin is no longer emptied, failed virus scans are not
 * retried, the signature state is no longer asked for. None of it fails —
 * nothing happens any more, and nobody notices.
 *
 * The scheduler therefore leaves a trace every minute. The system
 * management displays it and can say whether it runs at all.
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

// Abandoned chunked uploads leave part files under storage/app/chunks.
// Cleared hourly — the sessions expire after 24 hours of inactivity and
// the run itself is cheap.
Schedule::command('uploads:prune')
    ->hourly()
    ->withoutOverlapping()
    ->onOneServer();
