#!/bin/sh
set -e

# -----------------------------------------------------------------------------
# Which role does this container take?
#
# One image for everything, decided by the command. That leaves a single
# image to build, publish and update, and no version can drift between the
# roles.
# -----------------------------------------------------------------------------

ROLE="${1:-web}"

case "$ROLE" in
    web)
        echo "[role] web server (nginx + php-fpm)"
        exec supervisord -c /etc/supervisord.conf
        ;;

    queue)
        echo "[role] queue worker"
        # --max-time restarts the worker regularly: long-running PHP
        # processes accumulate memory, and after an update the old code
        # would otherwise keep running.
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
        echo "[role] scheduler"
        # schedule:work stays in the foreground and calls the due tasks
        # every minute — no cron needed in the container.
        exec php artisan schedule:work
        ;;

    *)
        echo "[role] unknown role '$ROLE'. Allowed: web, queue, reverb, scheduler" >&2
        exit 1
        ;;
esac
