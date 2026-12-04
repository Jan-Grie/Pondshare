<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],
    
    'azure' => [
        'active' => env('AZURE_ACTIVE', false),
        'client_id' => env('AZURE_CLIENT_ID'),
        'client_secret' => env('AZURE_CLIENT_SECRET'),
        'redirect' => env('AZURE_REDIRECT_URI'),
        'tenant' => env('AZURE_TENANT_ID'),
        'proxy' => env('PROXY')  // optionally
    ],

    /*
    |--------------------------------------------------------------------------
    | Anmeldung über Google
    |--------------------------------------------------------------------------
    |
    | Anders als bei Azure gibt es keinen eigenen Schalter: Sind die drei
    | Werte gesetzt, erscheint der Knopf auf der Anmeldeseite — sonst nicht.
    | Ein Schalter, den man zusätzlich zu den Zugangsdaten setzen muss, ist
    | nur eine weitere Stelle, an der man es vergessen kann.
    |
    | ACHTUNG: Google ist kein abgeschlossener Mandant. Jeder mit einem
    | Google-Konto kann sich hier anmelden, sofern nicht die Registrierung
    | abgeschaltet oder auf erlaubte Domains eingeschränkt ist. Beides steht
    | in der Systemverwaltung und gilt für Google ebenso wie für die
    | Anmeldung mit Passwort.
    |
    */

    'google' => [
        'client_id' => env('GOOGLE_CLIENT_ID'),
        'client_secret' => env('GOOGLE_CLIENT_SECRET'),
        'redirect' => env('GOOGLE_REDIRECT_URI'),

        // Nur Konten dieser Domain. Google zeigt dann von vornherein keine
        // anderen zur Auswahl — verlassen darf man sich darauf aber nicht,
        // der Parameter kommt vom Client. Der Controller prüft die Domain
        // deshalb nach der Anmeldung noch einmal selbst.
        'hosted_domain' => env('GOOGLE_HOSTED_DOMAIN'),
    ],

];
