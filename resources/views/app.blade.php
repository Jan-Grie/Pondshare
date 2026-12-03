<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" @class(['dark' => ($appearance ?? 'system') == 'dark'])>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        {{-- Inline script to detect system dark mode preference and apply it immediately --}}
        <script>
            (function() {
                const appearance = '{{ $appearance ?? "system" }}';

                if (appearance === 'system') {
                    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

                    if (prefersDark) {
                        document.documentElement.classList.add('dark');
                    }
                }
            })();
        </script>

        {{-- Inline style to set the HTML background color based on our theme in app.css --}}
        <style>
            html {
                background-color: oklch(1 0 0);
            }

            html.dark {
                background-color: oklch(0.145 0 0);
            }
        </style>

        <title inertia>{{ App\Models\SystemSetting::appName() }}</title>

        @if(\App\Models\SystemSetting::appLogoUrl() !== 'default')
            <link rel="icon" href="{{\App\Models\SystemSetting::appLogoUrl()}}" />            
        @else
            <link rel="icon" href="/favicon.ico" sizes="any">
            <link rel="icon" href="/favicon.svg" type="image/svg+xml">            
        @endif
        
        <link rel="apple-touch-icon" href="/apple-touch-icon.png">

        <link rel="preconnect" href="https://fonts.bunny.net">
        <link href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600" rel="stylesheet" />

        {{-- Verbindungsdaten fuer Reverb.

             Zur Laufzeit ausgeliefert statt beim Bauen eingebacken: Mit
             VITE_REVERB_* im Bundle braeuchte jede Installation mit eigener
             Domain ein eigenes Image. --}}
        @php($broadcast = \App\Support\BroadcastClientConfig::toArray())
        <meta name="broadcast-enabled" content="{{ $broadcast['enabled'] ? '1' : '0' }}">
        <meta name="broadcast-key" content="{{ $broadcast['key'] }}">
        <meta name="broadcast-host" content="{{ $broadcast['host'] }}">
        <meta name="broadcast-port" content="{{ $broadcast['port'] }}">
        <meta name="broadcast-scheme" content="{{ $broadcast['scheme'] }}">

        @viteReactRefresh
        @vite(['resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        @inertiaHead

        <!-- <script src="https://cdn.jsdelivr.net/npm/eruda"></script>
        <script>eruda.init();</script> -->
    </head>
    <body class="font-sans antialiased">
        @inertia
    </body>
</html>
