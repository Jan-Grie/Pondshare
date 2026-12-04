# syntax=docker/dockerfile:1

# =============================================================================
# Pondshare — ein Image für alle Rollen
#
# Früher waren es zwei Images (PHP-FPM und Apache), und der Anwendungscode lag
# in einem gemeinsamen Volume. Das brachte zwei Probleme mit sich:
#
#   - Beim Update wurden neue Dateien über die alten kopiert, aber gelöschte
#     Dateien blieben für immer liegen — entfernte Views, alte Routen,
#     verwaiste Klassen.
#   - Für einen Stack mussten zwei Images gepflegt und veröffentlicht werden.
#
# Jetzt steckt der Code unveränderlich im Image, und nur `storage` liegt im
# Volume. Welche Rolle ein Container übernimmt, entscheidet sein Kommando:
#
#   (ohne)   Webserver — nginx und PHP-FPM über supervisord
#   queue    Warteschlangen-Arbeiter
#   reverb   WebSocket-Server
#   scheduler  Zeitplaner
# =============================================================================


# --- Abhängigkeiten ----------------------------------------------------------
FROM composer:2 AS vendor

WORKDIR /app

COPY composer.json composer.lock ./

# --no-scripts: artisan braucht den vollständigen Code, den wir hier noch
# nicht haben. Die Skripte laufen später im finalen Abbild.
#
# ext-sockets übergehen: Die ClamAV-Anbindung (xenolope/quahog) verlangt die
# Erweiterung, das composer-Image bringt sie nicht mit. Hier wird nichts
# ausgeführt, nur heruntergeladen — und das Laufzeit-Abbild weiter unten
# installiert sie. Ohne diese Ausnahme liesse sich das Image gar nicht bauen.
RUN composer install \
    --no-dev \
    --no-interaction \
    --no-progress \
    --no-scripts \
    --prefer-dist \
    --optimize-autoloader \
    --ignore-platform-req=ext-sockets


# --- Frontend bauen ----------------------------------------------------------
#
# PHP statt node als Grundlage, und das aus einem Grund: Der Wayfinder-Plugin
# in vite.config.ts ruft während des Builds `php artisan wayfinder:generate`
# auf und erzeugt daraus die Routen-Helfer unter resources/js/actions und
# resources/js/routes. Diese Dateien sind in .gitignore aufgeführt, liegen
# also nicht im Repository — ein reines node-Image hätte hier keine Chance,
# und der Build bräche ab, sobald Vite die Importe auflösen will.
FROM php:8.3-cli-alpine AS frontend

RUN apk add --no-cache nodejs npm

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --fund=false

COPY . .
COPY --from=vendor /app/vendor ./vendor

# artisan startet die Anwendung. Ohne Schlüssel bricht sie beim Aufbau ab;
# gebraucht wird er hier für nichts, er muss nur vorhanden sein.
#
# Nur für diesen einen Befehl gesetzt, nicht per ENV: Ein ENV landet in den
# Metadaten des Images und wäre für jeden auslesbar, der es herunterlädt.
# Hier wäre das harmlos — aber ein Platzhalter, der aussieht wie ein
# Schlüssel, lädt zum Nachahmen an der falschen Stelle ein.
RUN APP_KEY=base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= npm run build


# --- Laufzeit ----------------------------------------------------------------
FROM php:8.3-fpm-alpine

# PHP 8.3: von Laravel 12 unterstützt und zugleich die Mindestversion für
# Laravel 13 — damit steht dem späteren Upgrade nichts im Weg.

RUN apk add --no-cache \
        bash \
        curl \
        nginx \
        supervisor \
        libzip \
        icu-libs \
        libpq \
        oniguruma \
    && apk add --no-cache --virtual .build-deps \
        $PHPIZE_DEPS \
        libzip-dev \
        icu-dev \
        postgresql-dev \
        oniguruma-dev \
        linux-headers \
    && docker-php-ext-install -j"$(nproc)" \
        pdo \
        pdo_pgsql \
        pgsql \
        mbstring \
        zip \
        intl \
        opcache \
        pcntl \
        sockets \
    && apk del .build-deps

# Upload-Limits. Ohne diese Datei gelten die PHP-Vorgaben (2M/8M) und
# Uploads scheitern mit einer wenig hilfreichen Meldung.
COPY docker/php/uploads.ini /usr/local/etc/php/conf.d/99-uploads.ini
COPY docker/php/opcache.ini /usr/local/etc/php/conf.d/99-opcache.ini
COPY docker/php/fpm-pool.conf /usr/local/etc/php-fpm.d/zz-pondshare.conf

COPY docker/nginx/default.conf /etc/nginx/http.d/default.conf
COPY docker/supervisord.conf /etc/supervisord.conf

WORKDIR /var/www/html

COPY --chown=www-data:www-data . .
COPY --from=vendor --chown=www-data:www-data /app/vendor ./vendor
COPY --from=frontend --chown=www-data:www-data /app/public/build ./public/build

# Jetzt ist der Code vollständig. Der Autoloader aus der vendor-Stufe kennt
# nur die Pakete — dort lag das Verzeichnis app/ noch gar nicht vor. Erst hier
# lässt sich eine Klassenliste erzeugen, die auch die eigenen Klassen enthält.
#
# composer wird dafür nur kurz gebraucht und direkt wieder entfernt: Ein
# Paketverwalter im Laufzeit-Abbild ist ein Werkzeug, das dort niemand
# aufrufen soll.
COPY --from=vendor /usr/bin/composer /usr/local/bin/composer

RUN composer dump-autoload --optimize --no-dev --no-interaction \
    && rm -f /usr/local/bin/composer \
    && rm -rf /var/www/html/node_modules \
    && mkdir -p storage/framework/cache \
               storage/framework/sessions \
               storage/framework/views \
               storage/logs \
               bootstrap/cache \
    && chown -R www-data:www-data storage bootstrap/cache \
    && rm -f .env

COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
COPY docker/role.sh /usr/local/bin/role.sh
RUN chmod +x /usr/local/bin/entrypoint.sh /usr/local/bin/role.sh

# Welcher Stand laeuft hier? Ohne diese Angabe bleibt bei einer Stoerung
# nur Raten — die Systemverwaltung zeigt sie deshalb an. Den Wert setzt der
# Veroeffentlichungslauf; ohne ihn steht dort schlicht "unbekannt".
ARG APP_VERSION=unbekannt
ARG APP_COMMIT=
ENV APP_VERSION=${APP_VERSION} \
    APP_COMMIT=${APP_COMMIT}

EXPOSE 80 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    CMD curl -fsS http://127.0.0.1/up || exit 1

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
CMD ["/usr/local/bin/role.sh", "web"]
