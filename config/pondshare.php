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
