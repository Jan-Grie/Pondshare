# Uebersetzungen

## Zwei getrennte Welten

Die Oberflaeche uebersetzt i18next im Browser, aus
`resources/js/i18n/resources/<sprache>/<namensraum>.json`. Alles, was der
Server erzeugt — Erfolgsmeldungen, Validierungsfehler, Mails — laeuft ueber
Laravel aus `lang/`.

Die Sprache des Servers stellt `App\Http\Middleware\SetLocale` je Anfrage
ein: zuerst die Einstellung des angemeldeten Nutzers, sonst der
Accept-Language-Kopf. Letzteres ist wichtig, weil Empfaenger eines
Freigabe-Links kein Konto haben.

Welche Sprachen es gibt, steht in `config/app.php` unter
`supported_locales`.

## validation.php neu erzeugen

`lang/de/validation.php` und `lang/nl/validation.php` sind erzeugt, nicht von
Hand gepflegt. Nach einem Laravel-Upgrade, das neue Regeln mitbringt:

```bash
php artisan lang:publish
php -r '$a=require "lang/en/validation.php"; file_put_contents("val-en.json", json_encode($a));'
python3 tools/i18n/validation-sprachen.py
```

Das Skript bricht ab, sobald fuer einen Schluessel keine Uebersetzung
hinterlegt ist — so bleibt keine Regel stillschweigend englisch.

## Vollstaendigkeit pruefen

```bash
# Oberflaeche: gleiche Schluessel in allen Sprachen?
python3 tools/i18n/pruefe-schluessel.py
```
