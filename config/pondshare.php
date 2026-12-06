<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Standard-Speicherkontingent
    |--------------------------------------------------------------------------
    |
    | Wert in Gigabyte, den ein neu angelegter Nutzer bekommt.
    |
    |   0  = unbegrenzt — für alle, die keinen eigenen Wert gesetzt haben
    |   50 = 50 GB pro Nutzer
    |
    | Über die Umgebung steuerbar, damit beim Anlegen eines Stacks in
    | Portainer kein Eingriff in der Anwendung nötig ist.
    |
    | Ein pro Nutzer gesetztes Kontingent hat Vorrang. Unbegrenzt wird in der
    | Datenbank als NULL abgebildet, nicht als 0 — 0 bedeutet dort „gar
    | nichts erlaubt".
    |
    */

    /*
    |--------------------------------------------------------------------------
    | Dürfen Nutzer ihr Konto selbst löschen?
    |--------------------------------------------------------------------------
    |
    | Steht das auf false, verschwindet der Abschnitt „Konto löschen" aus den
    | Einstellungen, und die Route weist den Versuch ab. Das Löschen bleibt
    | dann der Nutzerverwaltung vorbehalten.
    |
    | Gedacht für Installationen, in denen das Konto nicht dem Nutzer gehört,
    | sondern der Organisation — wer dort geht, soll nicht im Vorbeigehen
    | seine Ponds mitnehmen können.
    |
    | Vorgabe true: Das war das bisherige Verhalten, und eine Aktualisierung
    | soll niemandem stillschweigend etwas wegnehmen.
    |
    */

    'allow_account_deletion' => filter_var(
        env('ALLOW_ACCOUNT_DELETION', true),
        FILTER_VALIDATE_BOOLEAN
    ),

    /*
    |--------------------------------------------------------------------------
    | Ersten Zugang über SSO aufbauen
    |--------------------------------------------------------------------------
    |
    | Normalerweise legt die Einrichtung einen Admin mit Passwort an, damit
    | man überhaupt hineinkommt. Wer die Installation ausschliesslich über
    | Google oder Microsoft betreibt, will diesen Zugang gar nicht.
    |
    | Steht das auf true, erzeugt der Seeder keinen Admin. Stattdessen wird
    | die erste Person, die sich über SSO anmeldet, zum Administrator —
    | aber nur, solange es überhaupt keinen Nutzer gibt. Danach bekommt jede
    | weitere die normale Nutzerrolle.
    |
    | Das Zeitfenster steht jedem offen, der die Adresse kennt. Dasselbe gilt
    | für den vorgegebenen Admin mit Passwort; sicherer wird es erst, wenn
    | die Anmeldung auf erlaubte Domains eingeschränkt ist.
    |
    */

    'sso_bootstrap_admin' => filter_var(
        env('SSO_BOOTSTRAP_ADMIN', false),
        FILTER_VALIDATE_BOOLEAN
    ),

    /**
     * Sprache für neue Konten und für Besuch ohne Anmeldung.
     *
     * Bewusst nicht `app.locale`: Den Schlüssel setzt die Middleware
     * SetLocale bei jeder Anfrage auf die Sprache der anfragenden Person
     * um. Als dauerhafte Vorgabe wäre er nach der ersten Middleware
     * wertlos — man würde einen Wert speichern, der nie zur Geltung kommt.
     */
    'default_locale' => env('APP_LOCALE', 'en'),

    'default_user_quota_gb' => (int) env('DEFAULT_USER_QUOTA_GB', 0),

    /**
     * Derselbe Wert in Bytes, oder null bei unbegrenzt.
     */
    'default_user_quota_bytes' => ((int) env('DEFAULT_USER_QUOTA_GB', 0)) > 0
        ? ((int) env('DEFAULT_USER_QUOTA_GB', 0)) * 1024 ** 3
        : null,

    /*
    |--------------------------------------------------------------------------
    | Ablageort der Dateien
    |--------------------------------------------------------------------------
    |
    | Standard ist die lokale Platte im storage-Volume.
    |
    | ACHTUNG: Auf 's3' umzustellen genügt derzeit NICHT. Neun Stellen
    | brauchen einen echten Dateipfad — das Zusammensetzen der Upload-Stücke,
    | die ZIP-Erzeugung und der Virenscan. Für S3 müssten diese Dateien erst
    | temporär heruntergeladen werden. Der Schalter liegt hier vorbereitet,
    | die Umsetzung steht aus.
    |
    */

    'files_disk' => env('PONDSHARE_FILES_DISK', 'local'),

    /*
    |--------------------------------------------------------------------------
    | Virenscan
    |--------------------------------------------------------------------------
    |
    | Die Einstellungen liegen in config/clamav.php — hier stand eine Dublette,
    | die nie jemand gelesen hat.
    |
    | Zum Verhalten ohne Scanner: Ist CLAMAV_ENABLED nicht gesetzt, bekommen
    | Dateien den Zustand "skipped" statt "failed". Der Unterschied ist nicht
    | kosmetisch — "failed" meldet in der Oberfläche einen Defekt, obwohl nur
    | kein Scanner eingerichtet ist. Wird später einer nachgerüstet, holt
    | `php artisan clamav:rescan-failed` die übersprungenen Dateien nach.
    |
    */

];
