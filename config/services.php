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
        'proxy' => env('PROXY'),  // optionally
    ],

    /*
    |--------------------------------------------------------------------------
    | Signing in through Google
    |--------------------------------------------------------------------------
    |
    | Unlike Azure there is no switch of its own: with the three values set,
    | the button appears on the sign-in page, otherwise it does not.
    |
    | NOTE: Google is not a closed tenant. Anybody with a Google account can
    | sign in here unless registration is turned off or restricted to
    | allowed domains. Both live in the system management and apply to
    | Google just as they do to signing in with a password.
    |
    */

    'google' => [
        'client_id' => env('GOOGLE_CLIENT_ID'),
        'client_secret' => env('GOOGLE_CLIENT_SECRET'),
        'redirect' => env('GOOGLE_REDIRECT_URI'),

        // Accounts of this domain only. Google then offers no others, but
        // that cannot be relied on — the parameter comes from the client,
        // so the controller checks the domain again after the sign-in.
        'hosted_domain' => env('GOOGLE_HOSTED_DOMAIN'),
    ],

];
