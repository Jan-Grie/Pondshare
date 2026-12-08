#!/bin/sh
set -e

cd /var/www/html || exit 1

# -----------------------------------------------------------------------------
# Configuration comes from environment variables only.
#
# A .env inside the container would be misleading: it lives in the image and
# is back to its initial state on every restart. Laravel reads environment
# variables directly anyway.
# -----------------------------------------------------------------------------

# Which role this container plays. The call is
# `/usr/local/bin/role.sh <role>`, so the role is the second argument.
ROLE="${2:-web}"

log() { echo "[entrypoint:$ROLE] $*"; }

# -----------------------------------------------------------------------------
# Shared secrets
#
# Four containers share the storage volume and start at the same time. If
# each generated a key of its own, the web server and the queue worker would
# end up with different ones, and the worker could not decrypt what the web
# server stored.
#
# `ln` only creates a file if the name is still free, in a single atomic
# step. Who wins does not matter; afterwards everybody reads the same value.
# -----------------------------------------------------------------------------
SECRETS_DIR="/var/www/html/storage/app"
mkdir -p "$SECRETS_DIR"

persist_secret() {
    # $1 = file name, $2 = value for the first run
    _file="$SECRETS_DIR/$1"

    if [ ! -f "$_file" ]; then
        _tmp="$_file.$$"
        printf '%s' "$2" > "$_tmp"
        chmod 600 "$_tmp"
        ln "$_tmp" "$_file" 2>/dev/null || true
        rm -f "$_tmp"
    fi

    cat "$_file"
}

random_token() {
    head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n'
}

# --- APP_KEY -----------------------------------------------------------------
# Encrypts sessions and stored credentials. If it changes, every sign-in is
# invalid and encrypted fields are unreadable.
if [ -z "$APP_KEY" ]; then
    APP_KEY="$(persist_secret .appkey "base64:$(head -c 32 /dev/urandom | base64 | tr -d '\n')")"
    export APP_KEY
    log "APP_KEY taken from the storage volume"
    log "Note: if the volume is lost, sign-ins and encrypted fields"
    log "      cannot be recovered."
fi

# --- Reverb ------------------------------------------------------------------
# Credentials for the live updates. If none are given, they are generated
# here, so progress bars and notifications work without anything to fill in
# when the stack is created.
[ -n "$REVERB_APP_ID" ]     || REVERB_APP_ID="$(persist_secret .reverb_id "$(random_token)")"
[ -n "$REVERB_APP_KEY" ]    || REVERB_APP_KEY="$(persist_secret .reverb_key "$(random_token)")"
[ -n "$REVERB_APP_SECRET" ] || REVERB_APP_SECRET="$(persist_secret .reverb_secret "$(random_token)")"
export REVERB_APP_ID REVERB_APP_KEY REVERB_APP_SECRET

# Laravel only broadcasts through Reverb if the connection is selected.
# Without this the Reverb container would run but never get any work.
if [ -z "$BROADCAST_CONNECTION" ]; then
    BROADCAST_CONNECTION="reverb"
    export BROADCAST_CONNECTION
fi

# -----------------------------------------------------------------------------
# Directories and permissions
# -----------------------------------------------------------------------------
mkdir -p storage/app/private/ponds \
         storage/app/private/chunks \
         storage/framework/cache \
         storage/framework/sessions \
         storage/framework/views \
         storage/logs \
         bootstrap/cache

chown -R www-data:www-data storage bootstrap/cache 2>/dev/null || true

# -----------------------------------------------------------------------------
# Wait for the database
#
# depends_on only guarantees the start order, not readiness. Without this
# loop the migration fails on the first start because Postgres is still
# coming up.
# -----------------------------------------------------------------------------
if [ "${SKIP_DB_WAIT}" != "true" ]; then
    log "waiting for the database …"
    i=0
    until php -r '
        try {
            new PDO(
                sprintf("pgsql:host=%s;port=%s;dbname=%s",
                    getenv("DB_HOST") ?: "postgres",
                    getenv("DB_PORT") ?: "5432",
                    getenv("DB_DATABASE") ?: "pondshare"),
                getenv("DB_USERNAME") ?: "pondshare",
                getenv("DB_PASSWORD") ?: ""
            );
            exit(0);
        } catch (Throwable $e) { exit(1); }
    ' 2>/dev/null; do
        i=$((i + 1))
        if [ "$i" -ge 60 ]; then
            log "database unreachable after 60 attempts — giving up."
            exit 1
        fi
        sleep 2
    done
    log "database reachable"
fi

# -----------------------------------------------------------------------------
# Migrations — in the web server only
#
# Laravel does not lock migrations against each other. If all four roles ran
# them, two could try to create the same table. The other containers wait
# for the web server through depends_on instead.
# -----------------------------------------------------------------------------
if [ "$ROLE" = "web" ] && [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
    log "migrations …"
    php artisan migrate --force --no-interaction
fi

# -----------------------------------------------------------------------------
# Seeders — in the web server as well
#
# The default "true" matters: without it ${RUN_SEED} stayed empty, the
# comparison failed and the seeders never ran. A fresh database then had
# neither roles nor settings nor an admin account.
#
# Seeding on every start is harmless, all three seeders take it: RolesSeeder
# uses updateOrInsert, SystemSettingsSeeder insertOrIgnore, and the admin
# account is only created while there is no user at all.
# -----------------------------------------------------------------------------
if [ "$ROLE" = "web" ] && [ "${RUN_SEED:-true}" = "true" ]; then
    log "seeders …"
    if [ -n "$DB_SEED_CLASS" ]; then
        php artisan db:seed --force --no-interaction --class="$DB_SEED_CLASS"
    else
        php artisan db:seed --force --no-interaction
    fi
fi

# -----------------------------------------------------------------------------
# Caches
#
# Only here, not at build time: the configuration depends on environment
# variables that nobody knows while building.
#
# config and route end up under bootstrap/cache, which lives in the image,
# so every container has its own copy and gets in nobody's way.
# -----------------------------------------------------------------------------
php artisan config:cache --no-interaction
php artisan route:cache --no-interaction

# Compiled templates, on the other hand, land in the shared storage volume.
# If several containers wrote the same file at once, another one could read
# it half-written. The web server does this alone; the other roles find the
# files in place (or compile single ones on demand).
if [ "$ROLE" = "web" ]; then
    php artisan view:cache --no-interaction

    # storage/ lives in the volume, the link to it in the image, so after
    # an update it is missing and has to be set again.
    php artisan storage:link --no-interaction 2>/dev/null || true
fi

log "ready"

exec "$@"
