<?php

/*
|--------------------------------------------------------------------------
| Settings that may come from the database
|--------------------------------------------------------------------------
|
| This catalogue lists the values an administrator may change in the
| interface instead of touching the environment and rolling out the stack
| again. Provider, controller and interface read nothing but this file, so
| a new setting is one entry rather than code in three places.
|
| Order of precedence for every value:
|
|   1. If the group is listed in SETTINGS_LOCKED, the environment wins and
|      the interface only displays the value.
|   2. Otherwise the database wins, as soon as something is stored there.
|   3. Otherwise the environment variable.
|   4. Otherwise `default`.
|
| The lock lives in the environment, not in the interface: there, every
| administrator could open it themselves.
|
| Field types: text, email, zahl, auswahl, schalter, geheim.
| `geheim` is stored encrypted and never sent to the browser.
|
*/

return [

    /*
    | Comma-separated groups the environment claims for itself:
    |
    |   SETTINGS_LOCKED=mail,sso
    |
    | Empty means everything listed here can be changed in the interface.
    */
    'locked' => array_values(array_filter(array_map(
        fn ($bereich) => strtolower(trim($bereich)),
        explode(',', (string) env('SETTINGS_LOCKED', ''))
    ))),

    'groups' => [

        /*
        | Sending mail. Without a host Laravel writes to the log file
        | instead of sending, so `log` is a valid mode of operation rather
        | than an error state.
        */
        'mail' => [
            'fields' => [
                'mail_mailer' => [
                    'config' => 'mail.default',
                    'env' => 'MAIL_MAILER',
                    'type' => 'auswahl',
                    'options' => ['smtp', 'log'],
                    'default' => 'log',
                ],
                'mail_host' => [
                    'config' => 'mail.mailers.smtp.host',
                    'env' => 'MAIL_HOST',
                    'type' => 'text',
                ],
                'mail_port' => [
                    'config' => 'mail.mailers.smtp.port',
                    'env' => 'MAIL_PORT',
                    'type' => 'zahl',
                    'rules' => ['nullable', 'integer', 'min:1', 'max:65535'],
                    'default' => 587,
                ],
                // smtp and smtps, not tls and ssl.
                //
                // Since Laravel 11 this key names the scheme of the
                // connection, not the encryption. Symfony Mailer knows
                // exactly two values and throws on anything else: "The
                // \"ssl\" scheme is not supported".
                //
                // smtp  = plain start, then STARTTLS (usually port 587)
                // smtps = encrypted from the first line (port 465)
                'mail_scheme' => [
                    'config' => 'mail.mailers.smtp.scheme',
                    'env' => 'MAIL_SCHEME',
                    'type' => 'auswahl',
                    'options' => ['smtp', 'smtps'],
                    'default' => 'smtp',
                ],
                'mail_username' => [
                    'config' => 'mail.mailers.smtp.username',
                    'env' => 'MAIL_USERNAME',
                    'type' => 'text',
                ],
                'mail_password' => [
                    'config' => 'mail.mailers.smtp.password',
                    'env' => 'MAIL_PASSWORD',
                    'type' => 'geheim',
                ],
                'mail_from_address' => [
                    'config' => 'mail.from.address',
                    'env' => 'MAIL_FROM_ADDRESS',
                    'type' => 'email',
                    'default' => 'pondshare@localhost',
                ],
                'mail_from_name' => [
                    'config' => 'mail.from.name',
                    'env' => 'MAIL_FROM_NAME',
                    'type' => 'text',
                    'default' => 'Pondshare',
                ],
            ],
        ],

        /*
        | Signing in through Microsoft Entra and Google Workspace.
        |
        | The callback address is not listed here: it has to point at
        | <APP_URL>/auth/<provider>/callback, and any deviation is answered
        | with redirect_uri_mismatch. The application derives it itself.
        | To set it by hand, use GOOGLE_REDIRECT_URI or AZURE_REDIRECT_URI,
        | which take precedence.
        */
        'sso' => [
            'fields' => [
                'google_client_id' => [
                    'config' => 'services.google.client_id',
                    'env' => 'GOOGLE_CLIENT_ID',
                    'type' => 'text',
                ],
                'google_client_secret' => [
                    'config' => 'services.google.client_secret',
                    'env' => 'GOOGLE_CLIENT_SECRET',
                    'type' => 'geheim',
                ],
                'google_hosted_domain' => [
                    'config' => 'services.google.hosted_domain',
                    'env' => 'GOOGLE_HOSTED_DOMAIN',
                    'type' => 'text',
                ],
                'azure_active' => [
                    'config' => 'services.azure.active',
                    'env' => 'AZURE_ACTIVE',
                    'type' => 'schalter',
                ],
                'azure_client_id' => [
                    'config' => 'services.azure.client_id',
                    'env' => 'AZURE_CLIENT_ID',
                    'type' => 'text',
                ],
                'azure_client_secret' => [
                    'config' => 'services.azure.client_secret',
                    'env' => 'AZURE_CLIENT_SECRET',
                    'type' => 'geheim',
                ],
                'azure_tenant_id' => [
                    'config' => 'services.azure.tenant',
                    'env' => 'AZURE_TENANT_ID',
                    'type' => 'text',
                ],
            ],
        ],

        /*
        | Virus scanning. The address of the scanner belongs to the
        | infrastructure, but it is listed here so a setup that differs
        | from the shipped stack can change it without a restart.
        */
        'clamav' => [
            'fields' => [
                'clamav_enabled' => [
                    'config' => 'clamav.enabled',
                    'env' => 'CLAMAV_ENABLED',
                    'type' => 'schalter',
                ],
                'clamav_socket' => [
                    'config' => 'clamav.socket',
                    'env' => 'CLAMAV_SOCKET',
                    'type' => 'text',
                    'default' => 'tcp://clamav:3310',
                ],
                'clamav_timeout' => [
                    'config' => 'clamav.timeout',
                    'env' => 'CLAMAV_TIMEOUT',
                    'type' => 'zahl',
                    'rules' => ['nullable', 'integer', 'min:1', 'max:600'],
                    'default' => 30,
                ],
            ],
        ],

        /*
        | Language. Applies to new accounts and to every page that is
        | opened without signing in; signed-in users keep their own
        | setting.
        */
        'locale' => [
            'fields' => [
                'default_locale' => [
                    // Not app.locale: the SetLocale middleware overwrites
                    // that on every request with the language of the
                    // person asking.
                    'config' => 'pondshare.default_locale',
                    'env' => 'APP_LOCALE',
                    'type' => 'auswahl',
                    'options' => ['de', 'en', 'nl', 'fr'],
                    'default' => 'en',
                ],
                'fallback_locale' => [
                    'config' => 'app.fallback_locale',
                    'env' => 'APP_FALLBACK_LOCALE',
                    'type' => 'auswahl',
                    'options' => ['de', 'en', 'nl', 'fr'],
                    'default' => 'en',
                ],
            ],
        ],

    ],

];
