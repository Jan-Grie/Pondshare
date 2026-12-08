<?php

namespace App\Support;

/**
 * Connection details the browser needs for Reverb.
 *
 * These values used to be compiled into the bundle through `VITE_REVERB_*`
 * while building the frontend, which meant every installation with its own
 * domain needed its own image build — a general, public image was
 * impossible.
 *
 * They are determined at runtime now and delivered as meta tags.
 *
 * Default without any configuration: the browser connects to the address
 * of the application itself, on the usual port (443 or 80). The web server
 * in the container forwards `/app` to Reverb internally, so one reverse
 * proxy entry is enough and nobody has to open a second port.
 */
class BroadcastClientConfig
{
    public static function toArray(): array
    {
        $appUrl = (string) config('app.url');
        $parts = parse_url($appUrl) ?: [];

        $appHost = $parts['host'] ?? 'localhost';
        $appScheme = $parts['scheme'] ?? 'http';

        // Explicit values win — needed when Reverb runs behind an address
        // of its own instead of the /app path.
        $host = config('broadcasting.connections.reverb.client_host') ?: $appHost;

        $scheme = config('broadcasting.connections.reverb.client_scheme')
            ?: ($appScheme === 'https' ? 'https' : 'http');

        // A port in APP_URL applies — otherwise an installation under
        // http://host:8080 would send the browser to port 80 and the
        // connection would go nowhere. Without a port it stays at the usual
        // 443 or 80, which is how a reverse proxy answers.
        $port = config('broadcasting.connections.reverb.client_port')
            ?: ($parts['port'] ?? ($scheme === 'https' ? 443 : 80));

        return [
            'key' => (string) config('broadcasting.connections.reverb.key', ''),
            'host' => $host,
            'port' => (int) $port,
            'scheme' => $scheme,
            // Without a key Reverb is not set up. The frontend then skips
            // the connection attempt instead of reconnecting endlessly in
            // the background.
            'enabled' => (string) config('broadcasting.connections.reverb.key', '') !== '',
        ];
    }
}
