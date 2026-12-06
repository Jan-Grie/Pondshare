<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Stellt die Sprache der Anwendung je Anfrage ein.
 *
 * Ohne diese Middleware blieb der Server immer bei der Vorgabe aus
 * config/app.php — die Oberfläche schaltete um, Erfolgsmeldungen,
 * Validierungsfehler und Mails kamen aber weiter auf Englisch.
 *
 * Zwei Quellen, in dieser Reihenfolge:
 *
 *   1. Die Spracheinstellung des angemeldeten Nutzers.
 *   2. Der Accept-Language-Kopf des Browsers.
 *
 * Punkt 2 ist hier kein Beiwerk: Wer über einen Freigabe-Link kommt, hat
 * kein Konto und damit keine hinterlegte Sprache. Ohne diesen Rückgriff
 * bekämen genau die Leute, für die Pondshare gedacht ist, immer Englisch.
 *
 * Für Mails aus der Warteschlange ist nichts weiter nötig: Laravel merkt
 * sich beim Einstellen in die Warteschlange die aktuelle Sprache und
 * stellt sie beim Abarbeiten wieder her.
 */
class SetLocale
{
    public function handle(Request $request, Closure $next): Response
    {
        $supported = config('app.supported_locales', ['en']);

        $locale = $request->user()?->locale;

        if (! in_array($locale, $supported, true)) {
            $locale = $request->getPreferredLanguage($supported);
        }

        // Letzter Rueckgriff: die in der Verwaltung eingestellte
        // Vorgabe. Ohne sie bekaeme jemand mit einem Browser, dessen
        // Sprache wir nicht sprechen, immer Englisch — auch wenn die
        // Installation auf Deutsch steht.
        if (! in_array($locale, $supported, true)) {
            $locale = config('pondshare.default_locale');
        }

        if (in_array($locale, $supported, true)) {
            app()->setLocale($locale);
        }

        return $next($request);
    }
}
