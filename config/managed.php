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
                'mail_scheme' => [
                    'config' => 'mail.mailers.smtp.scheme',
                    'env' => 'MAIL_SCHEME',
                    'type' => 'auswahl',
                    'options' => ['tls', 'ssl'],
                    'default' => 'tls',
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

    ],

];
