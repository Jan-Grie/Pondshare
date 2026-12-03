<?php

namespace App\Support;

/**
 * Verbindungsdaten, die der Browser für Reverb braucht.
 *
 * Diese Werte wurden früher über `VITE_REVERB_*` beim Bauen des Frontends
 * ins Bundle kompiliert. Das hiess: Jede Installation mit eigener Domain
 * brauchte einen eigenen Image-Build — ein allgemeines, öffentliches Image
 * war damit unmöglich.
 *
 * Jetzt werden sie zur Laufzeit ermittelt und als meta-Tags ausgeliefert.
 *
 * **Standard ohne jede Konfiguration:** Der Browser verbindet sich zur
 * Adresse der Anwendung selbst, auf dem üblichen Port (443 oder 80). Der
 * Webserver im Container leitet `/app` intern an Reverb weiter. Dadurch
 * genügt ein einziger Reverse-Proxy-Eintrag, und niemand muss einen
 * zweiten Port öffnen.
 */
class BroadcastClientConfig
{
    public static function toArray(): array
    {
        $appUrl = (string) config('app.url');
        $parts  = parse_url($appUrl) ?: [];

        $appHost   = $parts['host'] ?? 'localhost';
        $appScheme = $parts['scheme'] ?? 'http';

        // Ausdrückliche Angaben haben Vorrang — nötig, wenn Reverb hinter
        // einer eigenen Adresse läuft statt über den /app-Pfad.
        $host = config('broadcasting.connections.reverb.client_host') ?: $appHost;

        $scheme = config('broadcasting.connections.reverb.client_scheme')
            ?: ($appScheme === 'https' ? 'https' : 'http');

        // Steht in APP_URL ein Port, gilt der — sonst käme der Browser bei
        // einer Installation unter http://host:8080 auf Port 80 heraus und
        // die Verbindung liefe ins Leere. Ohne Portangabe bleibt es beim
        // üblichen 443 beziehungsweise 80, denn genau so meldet sich ein
        // Reverse Proxy nach aussen.
        $port = config('broadcasting.connections.reverb.client_port')
            ?: ($parts['port'] ?? ($scheme === 'https' ? 443 : 80));

        return [
            'key'      => (string) config('broadcasting.connections.reverb.key', ''),
            'host'     => $host,
            'port'     => (int) $port,
            'scheme'   => $scheme,
            // Ohne Schlüssel ist Reverb nicht eingerichtet. Das Frontend
            // verzichtet dann auf den Verbindungsversuch, statt im Hintergrund
            // endlos zu reconnecten.
            'enabled'  => (string) config('broadcasting.connections.reverb.key', '') !== '',
        ];
    }
}
