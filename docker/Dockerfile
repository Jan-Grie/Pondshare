# syntax=docker/dockerfile:1

# =============================================================================
# Pondshare — one image for every role
#
# The code sits immutably in the image, and only `storage` lives in a
# volume. Which role a container takes is decided by its command:
#
#   (none)     web server — nginx and PHP-FPM through supervisord
#   queue      queue worker
#   reverb     WebSocket server
#   scheduler  scheduler
# =============================================================================


# --- Dependencies ------------------------------------------------------------
FROM composer:2 AS vendor

WORKDIR /app

COPY composer.json composer.lock ./

# --no-scripts: artisan needs the complete code, which is not here yet. The
# scripts run later in the final image.
#
# Skipping ext-sockets: the ClamAV binding (xenolope/quahog) requires the
# extension and the composer image does not ship it. Nothing is executed
# here, only downloaded, and the runtime image below installs it.
RUN composer install \
    --no-dev \
    --no-interaction \
    --no-progress \
    --no-scripts \
    --prefer-dist \
    --optimize-autoloader \
    --ignore-platform-req=ext-sockets


# --- Build the frontend ------------------------------------------------------
#
# PHP rather than node as the base, for one reason: the Wayfinder plugin in
# vite.config.ts calls `php artisan wayfinder:generate` during the build and
# generates the route helpers under resources/js/actions and
# resources/js/routes. Those files are gitignored, so a pure node image
# would fail as soon as Vite tries to resolve the imports.
FROM php:8.3-cli-alpine AS frontend

RUN apk add --no-cache nodejs npm

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --fund=false

COPY . .
COPY --from=vendor /app/vendor ./vendor

# artisan boots the application, which aborts without a key. It is needed
# for nothing here, it only has to exist.
#
# Set for this one command, not through ENV: an ENV ends up in the metadata
# of the image and could be read by anybody who pulls it.
RUN APP_KEY=base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= npm run build


# --- Runtime -----------------------------------------------------------------
FROM php:8.3-fpm-alpine

# PHP 8.3: supported by Laravel 12 and at the same time the minimum version
# for Laravel 13.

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

# Upload limits. Without this file the PHP defaults (2M/8M) apply and
# uploads fail with an unhelpful message.
COPY docker/php/uploads.ini /usr/local/etc/php/conf.d/99-uploads.ini
COPY docker/php/opcache.ini /usr/local/etc/php/conf.d/99-opcache.ini
COPY docker/php/fpm-pool.conf /usr/local/etc/php-fpm.d/zz-pondshare.conf

COPY docker/nginx/default.conf /etc/nginx/http.d/default.conf
COPY docker/supervisord.conf /etc/supervisord.conf

WORKDIR /var/www/html

COPY --chown=www-data:www-data . .
COPY --from=vendor --chown=www-data:www-data /app/vendor ./vendor
COPY --from=frontend --chown=www-data:www-data /app/public/build ./public/build

# Now the code is complete. The autoloader from the vendor stage only knows
# the packages — the app/ directory did not exist there yet. Only here can a
# class map be generated that contains the project's own classes.
#
# composer is needed briefly for that and removed right away: a package
# manager is not a tool anybody should call in the runtime image.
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

# Which version is running? The system management displays it. The value is
# set by the release run; without it, it simply reads "dev".
ARG APP_VERSION=dev
ARG APP_COMMIT=
ENV APP_VERSION=${APP_VERSION} \
    APP_COMMIT=${APP_COMMIT}

EXPOSE 80 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    CMD curl -fsS http://127.0.0.1/up || exit 1

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
CMD ["/usr/local/bin/role.sh", "web"]
