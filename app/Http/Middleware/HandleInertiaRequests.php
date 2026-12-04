<?php

namespace App\Http\Middleware;

use Illuminate\Foundation\Inspiring;
use Illuminate\Http\Request;
use Inertia\Middleware;
use App\Models\SystemSetting;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        [$message, $author] = str(Inspiring::quotes()->random())->explode('-');

        return [
            ...parent::share($request),
            // Flash-Meldungen ans Frontend durchreichen.
            //
            // Zahlreiche Controller setzen ->with('success', …) beziehungsweise
            // ->with('error', …); ohne diese Freigabe erreichte davon nichts
            // die Oberfläche — Fehlermeldungen verschwanden stillschweigend.
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error'   => fn () => $request->session()->get('error'),
            ],
            'app_name' => SystemSetting::appName(),
            'app_logo' => SystemSetting::appLogoUrl(),
            'app_background' => SystemSetting::appBackgroundUrl(),
            'app_background_veil' => SystemSetting::appBackgroundVeil(),
            // Traegt die Installation eine fremde Marke, steht auf den
            // oeffentlichen Seiten eine Zeile, die Pondshare nennt.
            'white_labelled' => SystemSetting::isWhiteLabelled(),
            'quote' => ['message' => trim($message), 'author' => trim($author)],
            'auth' => [
                'user' => fn () => $request->user()
                    ? $request->user()->toArray()
                    : null,
            ],            
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }
}
