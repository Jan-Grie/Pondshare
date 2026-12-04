<!DOCTYPE html>
{{-- data-brand-bg schaltet die Flaeche der aeusseren Seiten durchsichtig,
     damit das hinterlegte Hintergrundbild zu sehen ist. --}}
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}"
      @class(['dark' => ($appearance ?? 'system') == 'dark'])
      @if(\App\Models\SystemSetting::appBackgroundUrl()) data-brand-bg @endif>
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
                background-color: #ffffff;
            }

            html.dark {
                background-color: #121512;
            }
        </style>

        <meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
        <meta name="theme-color" content="#121512" media="(prefers-color-scheme: dark)">

        {{-- Eigene Primaerfarbe der Installation.

             Hier im Kopf und nicht aus dem Frontend heraus: Sonst zeigte die
             Seite einen Lidschlag lang Moor und spraenge dann um. --}}
        @php($markenFarbe = \App\Support\BrandPalette::cssFor(\App\Models\SystemSetting::appPrimaryColor()))
        @if($markenFarbe)
            <style>{!! $markenFarbe !!}</style>
        @endif

        <title inertia>{{ App\Models\SystemSetting::appName() }}</title>

        @if(\App\Models\SystemSetting::appLogoUrl() !== 'default')
            <link rel="icon" href="{{\App\Models\SystemSetting::appLogoUrl()}}" />            
        @else
            <link rel="icon" href="/favicon.ico" sizes="any">
            <link rel="icon" href="/favicon.svg" type="image/svg+xml">            
        @endif
        
        <link rel="apple-touch-icon" href="/apple-touch-icon.png">

        {{-- Instrument Sans liegt unter public/fonts und wird vom eigenen
             Server ausgeliefert. Kein Aufruf an eine fremde Schrift-API. --}}
        <link rel="preload" href="/fonts/instrument-sans-latin.woff2" as="font" type="font/woff2" crossorigin>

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
