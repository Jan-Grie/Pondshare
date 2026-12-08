<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Sets the language of the application per request.
 *
 * Three sources, in this order:
 *
 *   1. The language setting of the signed-in user.
 *   2. The Accept-Language header of the browser.
 *   3. The default configured in the admin area.
 *
 * Step 2 matters: whoever arrives through a share link has no account and
 * therefore no stored language.
 *
 * Queued mails need nothing further — Laravel remembers the current
 * language when queueing and restores it when the job runs.
 */
class SetLocale
{
    public function handle(Request $request, Closure $next): Response
    {
        $unterstuetzt = config('app.supported_locales', ['en']);

        $sprache = $request->user()?->locale;

        if (! in_array($sprache, $unterstuetzt, true)) {
            $sprache = $this->ausDemBrowser($request, $unterstuetzt);
        }

        // The default comes last. It only applies when neither account nor
        // browser contribute anything usable.
        if (! in_array($sprache, $unterstuetzt, true)) {
            $sprache = config('pondshare.default_locale');
        }

        if (in_array($sprache, $unterstuetzt, true)) {
            app()->setLocale($sprache);
        }

        return $next($request);
    }

    /**
     * The best match from the Accept-Language header, or null.
     *
     * Explicitly not `getPreferredLanguage()`: with no match at all it
     * returns the first language passed in rather than null, so every
     * rejection would look like a hit and the configured default would
     * never apply.
     *
     * The base language counts too: `de-AT` matches `de`, `fr-BE` matches
     * `fr`.
     */
    private function ausDemBrowser(Request $request, array $unterstuetzt): ?string
    {
        foreach ($request->getLanguages() as $gewuenscht) {
            $gewuenscht = strtolower(str_replace('_', '-', $gewuenscht));
            $grund = explode('-', $gewuenscht)[0];

            foreach ($unterstuetzt as $kandidat) {
                if (strtolower($kandidat) === $gewuenscht || strtolower($kandidat) === $grund) {
                    return $kandidat;
                }
            }
        }

        return null;
    }
}
