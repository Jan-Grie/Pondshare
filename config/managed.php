<?php

/*
|--------------------------------------------------------------------------
| Einstellungen, die aus der Datenbank kommen dürfen
|--------------------------------------------------------------------------
|
| Hier steht, welche Werte eine Administratorin in der Oberfläche ändern
| darf, statt dass jemand die Umgebung anfasst und den Stack neu ausrollt.
| Provider, Controller und Oberfläche lesen ausschliesslich dieses
| Verzeichnis — eine neue Einstellung ist deshalb ein Eintrag, kein neuer
| Code an drei Stellen.
|
| Rangfolge für jeden Wert:
|
|   1. Ist der Bereich in SETTINGS_LOCKED aufgeführt, gewinnt die
|      Umgebung. Die Oberfläche zeigt den Wert dann nur an.
|   2. Sonst gewinnt die Datenbank, sobald dort etwas steht.
|   3. Sonst die Umgebungsvariable.
|   4. Sonst `default`.
|
| Der Riegel liegt bewusst in der Umgebung und nicht in der Oberfläche:
| Läge er dort, könnte ihn jede Administratorin selbst öffnen, und er
| schützte vor genau dem nicht, wofür es ihn gibt.
|
| Feldtypen: text, email, zahl, auswahl, schalter, geheim.
| `geheim` wird verschlüsselt abgelegt und nie an den Browser geschickt.
|
*/

return [

    /*
    | Kommagetrennte Bereiche, die die Umgebung an sich zieht:
    |
    |   SETTINGS_LOCKED=mail,sso
    |
    | Leer heisst: alles hier Aufgeführte ist in der Oberfläche änderbar.
    */
    'locked' => array_values(array_filter(array_map(
        fn ($bereich) => strtolower(trim($bereich)),
        explode(',', (string) env('SETTINGS_LOCKED', ''))
    ))),

    'groups' => [

        /*
        | Mailversand. Ohne Host schreibt Laravel in die Logdatei, statt zu
        | senden — die Auswahl `log` ist also kein Fehlerzustand, sondern
        | eine gültige Betriebsart.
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
                // smtp und smtps, nicht tls und ssl.
                //
                // Seit Laravel 11 nennt dieser Schluessel das Schema der
                // Verbindung, nicht mehr die Verschluesselung. Symfony
                // Mailer kennt genau zwei Werte und wirft bei allem
                // anderen: "The \"ssl\" scheme is not supported". Die
                // alten Namen stammen von MAIL_ENCRYPTION, das es nicht
                // mehr gibt.
                //
                // smtp  = Klartext-Start, dann STARTTLS (ueblich: Port 587)
                // smtps = von der ersten Zeile an verschluesselt (Port 465)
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
        | Anmeldung über Microsoft Entra und Google Workspace.
        |
        | Die Rückkehradresse steht hier bewusst nicht: Sie muss auf
        | <APP_URL>/auth/<anbieter>/callback zeigen, und jede Abweichung
        | beantwortet der Anbieter mit redirect_uri_mismatch. Die App
        | leitet sie deshalb selbst ab — eine Fehlerquelle weniger. Wer sie
        | doch von Hand setzen will, nimmt GOOGLE_REDIRECT_URI oder
        | AZURE_REDIRECT_URI; die haben Vorrang.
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
        | Virenprüfung. Die Adresse des Scanners gehört eigentlich zur
        | Infrastruktur — sie steht hier trotzdem, weil die Vorgabe
        | `tcp://clamav:3310` zum mitgelieferten Stack passt und ein
        | abweichender Aufbau sie sonst nur über einen Neustart ändern
        | könnte. Ob überhaupt geprüft wird, ist ohnehin eine
        | Betriebsentscheidung.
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
        | Sprache. Betrifft neue Konten und alle Seiten, die ohne Anmeldung
        | aufgerufen werden — wer angemeldet ist, bekommt weiterhin seine
        | eigene Einstellung.
        */
        'locale' => [
            'fields' => [
                'default_locale' => [
                    // Nicht app.locale: Das setzt die Middleware
                    // SetLocale bei jeder Anfrage auf die Sprache der
                    // anfragenden Person um.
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
