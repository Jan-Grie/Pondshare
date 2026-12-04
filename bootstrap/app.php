<?php

use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;



return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Hinter einem Reverse Proxy.
        //
        // Der Proxy beendet HTTPS und reicht die Anfrage per HTTP weiter.
        // Ohne diese Angabe hält Laravel die Verbindung für unverschlüsselt
        // und setzt http:// in Freigabe-Links und Mails — Browser blockieren
        // solche Inhalte auf einer HTTPS-Seite.
        //
        // Bewusst ohne Voreinstellung: Wer den Weiterleitungs-Kopfzeilen
        // traut, ohne einen Proxy davor zu haben, lässt zu, dass ein Besucher
        // seine eigene Herkunftsadresse behauptet. Der Docker-Stack setzt die
        // Variable, weil dort ein Proxy zum Aufbau gehört.
        if ($proxies = env('TRUSTED_PROXIES')) {
            $middleware->trustProxies(
                at: $proxies === '*' ? '*' : explode(',', $proxies),
                headers: Request::HEADER_X_FORWARDED_FOR
                    | Request::HEADER_X_FORWARDED_HOST
                    | Request::HEADER_X_FORWARDED_PORT
                    | Request::HEADER_X_FORWARDED_PROTO
                    | Request::HEADER_X_FORWARDED_AWS_ELB,
            );
        }

        $middleware->encryptCookies(except: ['appearance', 'sidebar_state']);

        $middleware->web(append: [
            // Vor HandleInertiaRequests: Was dort an die Seite weitergereicht
            // wird, soll schon in der richtigen Sprache stehen.
            \App\Http\Middleware\SetLocale::class,
            HandleAppearance::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);

        $middleware->alias([
            'password.change' => \App\Http\Middleware\EnsurePasswordIsChanged::class,
            'activated' => \App\Http\Middleware\EnsureAccountIsActivated::class,
        ]);   
    })
    ->withExceptions(function (Exceptions $exceptions) {
        $exceptions->respond(function (Response $response, Throwable $exception, Request $request) {
            if (! app()->environment(['local', 'testing']) && in_array($response->getStatusCode(), [500, 503, 404, 403])) {
                return Inertia::render('ErrorPage', ['status' => $response->getStatusCode()])
                    ->toResponse($request)
                    ->setStatusCode($response->getStatusCode());
            }

            if ($response->getStatusCode() === 419) {
                return back()->with([
                    'message' => 'The page expired, please try again.',
                ]);
            }

            return $response;
        });
    })->create();
