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
 * Drei Quellen, in dieser Reihenfolge:
 *
 *   1. Die Spracheinstellung des angemeldeten Nutzers.
 *   2. Der Accept-Language-Kopf des Browsers.
 *   3. Die in der Verwaltung eingestellte Vorgabe.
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
        $unterstuetzt = config('app.supported_locales', ['en']);

        $sprache = $request->user()?->locale;

        if (! in_array($sprache, $unterstuetzt, true)) {
            $sprache = $this->ausDemBrowser($request, $unterstuetzt);
        }

        // Erst hier die Vorgabe. Sie greift nur, wenn weder ein Konto noch
        // der Browser etwas Brauchbares beisteuern.
        if (! in_array($sprache, $unterstuetzt, true)) {
            $sprache = config('pondshare.default_locale');
        }

        if (in_array($sprache, $unterstuetzt, true)) {
            app()->setLocale($sprache);
        }

        return $next($request);
    }

    /**
     * Die beste Übereinstimmung aus dem Accept-Language-Kopf — oder null.
     *
     * Ausdrücklich nicht `getPreferredLanguage()`: Findet die Methode
     * keine Übereinstimmung, liefert sie nicht null zurück, sondern die
     * erste übergebene Sprache. Jede Absage sähe damit wie ein Treffer
     * aus, und die eingestellte Vorgabe käme nie zum Zug — bei einem
     * spanischen Browser bekäme man Englisch, weil das in
     * supported_locales zufällig vorn steht, statt der Hauseinstellung.
     *
     * Verglichen wird auch die Grundsprache: `de-AT` zählt als Treffer
     * für `de`, `fr-BE` für `fr`.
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
