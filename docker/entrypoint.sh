#!/bin/sh
set -e

cd /var/www/html || exit 1

# -----------------------------------------------------------------------------
# Konfiguration kommt ausschliesslich aus Umgebungsvariablen.
#
# Eine .env im Container waere irrefuehrend: Sie liegt im Image und ist bei
# jedem Neustart wieder der Ausgangszustand. Laravel liest Umgebungsvariablen
# ohnehin direkt.
# -----------------------------------------------------------------------------

# Welche Rolle dieser Container spielt. Der Aufruf lautet
# `/usr/local/bin/role.sh <rolle>`, die Rolle steht also an zweiter Stelle.
ROLE="${2:-web}"

log() { echo "[entrypoint:$ROLE] $*"; }

# -----------------------------------------------------------------------------
# Gemeinsame Geheimnisse
#
# Vier Container teilen sich das storage-Volume und starten gleichzeitig.
# Wuerde jeder fuer sich einen Schluessel erzeugen, haetten Webserver und
# Warteschlangen-Arbeiter verschiedene — der Arbeiter koennte dann nicht
# entschluesseln, was der Webserver gespeichert hat.
#
# `ln` legt eine Datei nur an, wenn der Name noch frei ist, und das in einem
# einzigen untrennbaren Schritt. Wer gewinnt, ist gleichgueltig; danach lesen
# alle denselben Wert.
# -----------------------------------------------------------------------------
SECRETS_DIR="/var/www/html/storage/app"
mkdir -p "$SECRETS_DIR"

persist_secret() {
    # $1 = Dateiname, $2 = Wert fuer den Erstanlauf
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
# Verschluesselt Sitzungen und gespeicherte Zugangsdaten. Aendert er sich,
# sind alle Anmeldungen ungueltig und verschluesselte Felder unlesbar.
if [ -z "$APP_KEY" ]; then
    APP_KEY="$(persist_secret .appkey "base64:$(head -c 32 /dev/urandom | base64 | tr -d '\n')")"
    export APP_KEY
    log "APP_KEY aus dem storage-Volume"
    log "Hinweis: Geht das Volume verloren, sind Anmeldungen und"
    log "         verschluesselte Felder nicht wiederherstellbar."
fi

# --- Reverb ------------------------------------------------------------------
# Zugangsdaten fuer die Live-Aktualisierung. Werden sie nicht vorgegeben,
# erzeugen wir sie — so laufen Fortschrittsbalken und Benachrichtigungen,
# ohne dass beim Anlegen des Stacks etwas einzutragen waere.
[ -n "$REVERB_APP_ID" ]     || REVERB_APP_ID="$(persist_secret .reverb_id "$(random_token)")"
[ -n "$REVERB_APP_KEY" ]    || REVERB_APP_KEY="$(persist_secret .reverb_key "$(random_token)")"
[ -n "$REVERB_APP_SECRET" ] || REVERB_APP_SECRET="$(persist_secret .reverb_secret "$(random_token)")"
export REVERB_APP_ID REVERB_APP_KEY REVERB_APP_SECRET

# Laravel sendet nur dann ueber Reverb, wenn die Verbindung auch ausgewaehlt
# ist. Ohne das liefe der Reverb-Container, bekaeme aber nie etwas zu tun.
if [ -z "$BROADCAST_CONNECTION" ]; then
    BROADCAST_CONNECTION="reverb"
    export BROADCAST_CONNECTION
fi

# -----------------------------------------------------------------------------
# Verzeichnisse und Rechte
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
# Auf die Datenbank warten
#
# depends_on garantiert nur die Startreihenfolge, nicht die Bereitschaft.
# Ohne diese Schleife scheitert die Migration beim ersten Start, weil Postgres
# noch hochfaehrt.
# -----------------------------------------------------------------------------
if [ "${SKIP_DB_WAIT}" != "true" ]; then
    log "warte auf die Datenbank …"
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
            log "Datenbank nach 60 Versuchen nicht erreichbar — breche ab."
            exit 1
        fi
        sleep 2
    done
    log "Datenbank erreichbar"
fi

# -----------------------------------------------------------------------------
# Migrationen — ausschliesslich im Webserver
#
# Laravel sperrt Migrationen nicht gegeneinander ab. Liessen alle vier Rollen
# sie laufen, koennten zwei dieselbe Tabelle anlegen wollen. Die uebrigen
# Container warten stattdessen ueber depends_on auf den Webserver.
# -----------------------------------------------------------------------------
if [ "$ROLE" = "web" ] && [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
    log "Migrationen …"
    php artisan migrate --force --no-interaction
fi

# -----------------------------------------------------------------------------
# Seeder — ebenfalls nur im Webserver
#
# Vorgabe "true", und das ist wichtig: Ohne Vorgabewert blieb ${RUN_SEED} leer,
# der Vergleich schlug fehl und der Seeder lief bei keiner Installation. Eine
# frische Datenbank hatte dann weder Rollen noch Einstellungen noch einen
# Admin-Zugang — und die Anwendung hiess "Laravel", weil der Name aus den
# Einstellungen fehlte.
#
# Bei jedem Start zu saeen ist unbedenklich, alle drei Seeder vertragen das:
# RolesSeeder nutzt updateOrInsert, SystemSettingsSeeder insertOrIgnore, und
# der Admin-Zugang entsteht nur, solange es ueberhaupt keinen Nutzer gibt.
# -----------------------------------------------------------------------------
if [ "$ROLE" = "web" ] && [ "${RUN_SEED:-true}" = "true" ]; then
    log "Seeder …"
    if [ -n "$DB_SEED_CLASS" ]; then
        php artisan db:seed --force --no-interaction --class="$DB_SEED_CLASS"
    else
        php artisan db:seed --force --no-interaction
    fi
fi

# -----------------------------------------------------------------------------
# Caches
#
# Erst hier, nicht beim Bauen: Die Konfiguration haengt an Umgebungsvariablen,
# die zur Bauzeit noch niemand kennt.
#
# config und route landen unter bootstrap/cache — das liegt im Image, jeder
# Container hat also seine eigene Kopie und kommt niemandem in die Quere.
# -----------------------------------------------------------------------------
php artisan config:cache --no-interaction
php artisan route:cache --no-interaction

# Uebersetzte Vorlagen landen dagegen im gemeinsamen storage-Volume. Schrieben
# mehrere Container gleichzeitig dieselbe Datei, koennte ein anderer sie halb
# geschrieben lesen. Der Webserver uebernimmt das allein; die uebrigen Rollen
# finden die Dateien vor (oder erzeugen sie bei Bedarf einzeln nach).
if [ "$ROLE" = "web" ]; then
    php artisan view:cache --no-interaction

    # storage/ liegt im Volume, der Verweis darauf im Image — nach einem
    # Update fehlt er also und muss neu gesetzt werden.
    php artisan storage:link --no-interaction 2>/dev/null || true
fi

log "bereit"

exec "$@"
