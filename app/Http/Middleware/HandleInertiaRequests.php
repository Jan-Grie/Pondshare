<?php

namespace App\Http\Middleware;

use App\Models\SystemSetting;
use Illuminate\Foundation\Inspiring;
use Illuminate\Http\Request;
use Inertia\Middleware;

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
            // Flash messages passed through to the frontend.
            //
            // Many controllers set ->with('success', …) or
            // ->with('error', …); without this nothing of it reaches the
            // interface and error messages disappear quietly.
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
            // The language the server settled on.
            //
            // Not auth.user.locale: whoever arrives through a share link
            // has no account. The SetLocale middleware decides this
            // correctly; it only needs a way forward.
            'locale' => fn () => app()->getLocale(),
            'app_name' => SystemSetting::appName(),
            'app_company' => SystemSetting::appCompany(),
            'app_logo' => SystemSetting::appLogoUrl(),
            'app_background' => SystemSetting::appBackgroundUrl(),
            'app_background_veil' => SystemSetting::appBackgroundVeil(),
            // If the installation carries somebody else's brand, the public
            // pages carry a line naming Pondshare.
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
