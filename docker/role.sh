#!/bin/sh
set -e

# -----------------------------------------------------------------------------
# Welche Rolle übernimmt dieser Container?
#
# Ein Image für alles — das Kommando entscheidet. Dadurch gibt es nur ein
# Image zu bauen, zu veröffentlichen und zu aktualisieren, und es kann
# zwischen den Rollen keine Versionsabweichung geben.
# -----------------------------------------------------------------------------

ROLE="${1:-web}"

case "$ROLE" in
    web)
        echo "[role] Webserver (nginx + php-fpm)"
        exec supervisord -c /etc/supervisord.conf
        ;;

    queue)
        echo "[role] Warteschlangen-Arbeiter"
        # --max-time sorgt für einen regelmässigen Neustart: Lange laufende
        # PHP-Prozesse sammeln Speicher an, und nach einem Update läuft sonst
        # weiter der alte Code.
        exec php artisan queue:work \
            --sleep=3 \
            --tries=3 \
            --max-time=3600 \
            --timeout="${QUEUE_TIMEOUT:-900}"
        ;;

    reverb)
        echo "[role] Reverb (WebSockets)"
        exec php artisan reverb:start --host=0.0.0.0 --port=8080
        ;;

    scheduler)
        echo "[role] Zeitplaner"
        # schedule:work bleibt im Vordergrund und ruft jede Minute die
        # fälligen Aufgaben auf — kein cron im Container nötig.
        exec php artisan schedule:work
        ;;

    *)
        echo "[role] Unbekannte Rolle '$ROLE'. Erlaubt: web, queue, reverb, scheduler" >&2
        exit 1
        ;;
esac
