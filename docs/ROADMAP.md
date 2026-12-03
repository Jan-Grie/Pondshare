# Pondshare — Umsetzungsplan

Stand: 2026-12-03 · Branch: `dev`

Arbeitsdokument. Reihenfolge ist nach Abhängigkeit und Dringlichkeit sortiert,
nicht nach Aufwand. Dateiangaben beziehen sich auf den Stand von `dev` am
Erstellungsdatum.

---

## Leitlinie

Pondshare ist **kein Google-Drive-Ersatz** und sollte keiner werden. Kein
Co-Editing, keine Versionierung, kein Desktop-Sync — da ist der Kampf verloren.

Der Schwerpunkt liegt auf der **Außengrenze**: Leute ohne Konto, die Dateien
bringen und holen. Zusammenarbeit und Ordner werden gebaut, damit die *interne*
Seite nicht mehr wehtut — nicht, um Feature-Parität mit Drive zu erreichen.

Daraus folgt die wichtigste Produktregel:

> **Empfänger brauchen niemals ein Konto.** Das ist das stärkste Argument
> gegenüber Dropbox und darf durch kein Feature aufgeweicht werden.

---

## Phase 0 — Blocker

Kleine Eingriffe, die alles andere erst sinnvoll machen. Erledigen, bevor
Features angefasst werden.

### 0.1 Upload-Limit im Docker-Image

**Problem:** Im Image gibt es keine `php.ini`-Overrides — weder in
`docker/Dockerfile` noch unter `docker/apache/`. Es greifen die PHP-Defaults:
`upload_max_filesize = 2M`, `post_max_size = 8M`.

`PondFileController.php:48-51` leitet das Größenlimit genau daraus ab:

```php
$maxUpload = $this->convertToBytes(ini_get('upload_max_filesize'));
$postMax   = $this->convertToBytes(ini_get('post_max_size'));
$maxBytes = min($maxUpload, $postMax);
```

→ **Maximale Uploadgröße in der Docker-Installation: 2 MB.**

Die `client_max_body_size 2G` in `docker/nginx/default.conf:10` hilft nicht:
Das Compose nutzt den `apache`-Service, und PHP begrenzt unabhängig davon.

- [x] `php.ini`-Overrides ins Image — `docker/php/uploads.ini` wird nach
      `conf.d/99-uploads.ini` kopiert (5G, 200 Dateien pro Request)
- [x] **Fehlermeldung präzisiert.** Laravel meldete nur
      „The files.N failed to upload", wenn PHP den Upload verwarf. Jetzt steht
      das tatsächliche Limit darin, in de/en/nl.
- [x] **Bug nebenbei:** Laravels `max:`-Regel rechnet bei Dateien in
      Kilobyte, der Code übergab Bytes. Das Limit war um Faktor 1024 zu hoch
      und hat nie gegriffen. In beiden Upload-Pfaden korrigiert.
- [ ] Gegen die laufende Registry-Instanz prüfen, ob dort bereits eine
      abweichende ini liegt

### Stolperfalle: `artisan serve` sieht die php.ini nicht

Kostete eine Debugging-Runde und ist nicht offensichtlich:

`ServeCommand::$passthroughVariables` ist eine **Whitelist**. Alle übrigen
Umgebungsvariablen werden für den Server-Subprozess aktiv entfernt — darunter
`PHP_INI_SCAN_DIR`, über das Herd Lite den Pfad zu zusätzlichen ini-Dateien
setzt. Die Liste kennt `HERD_PHP_81…84_INI_SCAN_DIR`, aber weder die
allgemeine Variable noch PHP 8.5.

Folge: `php -i` meldet 5G, der Entwicklungsserver arbeitet mit 2M — und das
Limit steht in keiner Datei, die man naheliegend durchsucht.

- [x] `AppServiceProvider::allowPhpIniScanDirDuringServe()` ergänzt
      `PHP_INI_SCAN_DIR` und `HERD_PHP_85_INI_SCAN_DIR` in der Whitelist
- [ ] Mittelfristig: Limit als `SystemSetting` statt aus `ini_get()` ableiten —
      dann im Admin-Bereich konfigurierbar

### 0.2 PHP 8.5 — Deprecation zerschießt Responses

**Problem:** `config/database.php:62` und `:82` nutzen `PDO::MYSQL_ATTR_SSL_CA`,
seit PHP 8.5 deprecated. Die Notice wird **vor dem DOCTYPE** in jede Response
geschrieben, zerstört das Layout und würde auch Inertias JSON-Responses
beschädigen.

- [x] Auf `\Pdo\Mysql::ATTR_SSL_CA` umstellen, mit Fallback für PHP < 8.4

> **Hinweis:** Wird die MySQL-Verbindung im Zuge von Phase 0.5 ganz entfernt,
> erledigt sich dieser Punkt von selbst — die Konstante wird dann nicht mehr
> ausgewertet. Reihenfolge entsprechend abwägen: Entweder jetzt schnell fixen
> (die App ist sonst lokal unter PHP 8.5 kaum bedienbar) oder direkt mit
> Phase 0.5 anfangen.

### 0.3 ZIP-Download: Namenskollision

**Problem:** An beiden ZIP-Stellen wird flach hinzugefügt:

```php
$zip->addFile($fullPath, $file->name . '.' . $file->extension);
```

`ShareLinkController.php:382` und `PondFileController.php:197`. Zwei Dateien
namens `logo.png` im selben Pond überschreiben sich im Archiv.

- [x] Durch Phase 4 (Ordner) behoben — `File::archivePath()` liefert den
      Eintragsnamen inklusive Ordnerpfad, Kollisionen sind damit ausgeschlossen

### 0.4 Lokale Entwicklung

- [ ] Pest 3.8.4 zieht `paratest` 7.8.4 (nur `~8.2 || ~8.3 || ~8.4`) — bricht
      `composer install` unter PHP 8.5. Workaround: `--no-dev`, dann aber keine
      Tests lokal. Löst sich mit dem Laravel-13-Upgrade (Pest 4).

---

## Phase 0.5 — Umstellung auf PostgreSQL

**Entschieden.** Vor allen Feature-Phasen, weil jede weitere Migration und jede
ausgelieferte Installation den Umstieg teurer macht. Zum jetzigen Zeitpunkt
existiert außer der Testinstanz nichts, was migriert werden müsste.

### Warum

Der konkrete, heute vorhandene Grund ist die **Suche**. `SearchController`
sucht durchgängig mit `LIKE '%begriff%'` (Zeilen 37, 45, 60, 75, 92-93) über
Ponds, Dateien, Links und Nutzer. Ein führendes `%` kann **keinen Index
nutzen** — jede Suche ist ein vollständiger Tabellenscan. Fällt bei leeren
Tabellen nicht auf, bei 200.000 Dateien schon.

Postgres bietet dafür einen Weg, den MySQL nicht hat:

- **`pg_trgm` + GIN-Index** macht `LIKE '%...%'` indizierbar
- **Volltextsuche mit deutschem Stemming** (`to_tsvector('german', …)`) —
  relevant bei Komposita wie „Druckdatenfreigabe"
- Perspektivisch: Laravel 13s `whereVectorSimilarTo()` für semantische Suche
  setzt Postgres + `pgvector` voraus

Für alles andere — Sessions, Cache, Queue, Metadaten-CRUD — gibt es bei diesen
Datenmengen **keinen messbaren Unterschied**. Die Umstellung wird nicht mit
Geschwindigkeit begründet, sondern mit dem Suchpfad.

### Aufwand: gering

Die Codebasis ist bereits weitgehend datenbankagnostisch. Im gesamten Projekt
existieren nur **zwei** Raw-SQL-Stellen, beide portabel:

- `AllowedEmailDomain.php:26` — `whereRaw('1 = 0')`
- `DashboardController.php:158` — `DB::raw("COUNT(*) as count")`

Alle Spaltentypen stammen aus dem Schema Builder.

### Schritte

- [x] `pgsql`-Treiber im Docker-Image (`pdo_pgsql`, `pgsql`) statt bzw.
      zusätzlich zu `pdo_mysql` — `docker/Dockerfile:20`
- [x] `.env.example` und `config/database.php` auf `pgsql` als Default
- [x] `docker-compose.yml`: `mysql`-Service durch `postgres:17` ersetzen,
      Volume, Health-Check und die `DB_*`-Variablen anpassen
- [x] `enum('permission', ['read','write'])` in
      `2026_03_30_000002_create_pond_collaborators_table.php:15` auf `string`
      plus Validierung umstellen. Postgres bildet Enums als CHECK-Constraint
      ab — funktioniert, ist aber beim Ändern unhandlich, und `string` ist
      ohnehin Laravel-Konvention
- [x] `->json('metadata')` in `2026_03_30_000001_create_activity_logs_table.php:16`
      auf `jsonb` — nur `jsonb` ist mit GIN indizierbar
- [x] Migrationen gegen Postgres durchlaufen lassen und die App manuell testen
      (Upload, Share-Link, externer Upload, Papierkorb, Suche, Dashboard)
- [x] README und Portainer-Dokumentation anpassen

### Direkt danach sinnvoll

- [x] `pg_trgm`-Extension aktivieren und GIN-Indizes auf die Spalten setzen,
      gegen die `SearchController` sucht — der eigentliche Zweck der Umstellung
- [ ] Prüfen, ob Volltextsuche mit deutschem Wörterbuch die `LIKE`-Suche
      ablösen soll oder ergänzt

### Offen

- [ ] Nur Postgres unterstützen oder MySQL weiter mitführen? Eloquent macht
      Zweigleisigkeit fast gratis, aber es verdoppelt die Testmatrix und die
      Docker-Dokumentation. Vorschlag: **nur Postgres**, solange niemand
      danach fragt

---

## Phase 1 — Zusammenarbeit freischalten

**Das Fundament.** Phasen 2–4 bauen darauf auf.

Das Datenmodell steht bereits: `PondCollaborator` mit `permission`-Enum
(`read` / `write`) und Unique-Constraint auf `(pond_id, user_id)`.

**Was blockiert:** 8 hartkodierte Owner-Checks der Form
`$pond->user_id !== Auth::id()` in:

- `app/Http/Controllers/PondFileController.php` (u. a. Zeile 44)
- `app/Http/Controllers/ShareLinkController.php`
- `app/Http/Controllers/ExternalUploadLinkController.php`

Diese ignorieren die Collaborator-Tabelle vollständig. Gleichzeitig existieren
`PondPolicy` und `FilePolicy` mit bereits 12 `authorize()`-Aufrufen — die
Migration von direkten Checks zu Policies ist also auf halbem Weg stecken
geblieben.

- [x] Die 8 Owner-Checks durch `authorize()` gegen `PondPolicy` ersetzen
- [x] `PondPolicy` um Collaborator-Auswertung erweitern (`read` / `write`)
- [ ] UI: Mitglieder eines Ponds verwalten (einladen, Recht ändern, entfernen)
- [x] Prüfen, ob `FilePolicy` dieselbe Lücke hat

**Fertig, wenn:** Ein `write`-Collaborator kann in einen fremden Pond hochladen
und Dateien löschen, ein `read`-Collaborator nur herunterladen.

---

## Phase 2 — Link-Typen vereinheitlichen — ERLEDIGT

`share_links` und `external_upload_links` waren bis auf ein Feld identisch
(`download_count` gegen `upload_count`) — die Modelle sogar byteweise bis auf
ein Leerzeichen. Beide sind durch **eine** `links`-Tabelle ersetzt.

```
links: pond_id, name, token, password_enabled, password_hash, expires_at,
       can_download, can_upload, download_count, upload_count
```

**Der Gewinn ist nicht das Aufräumen**, sondern die Kombination, die vorher
unmöglich war: ein Link, der Download *und* Upload erlaubt. Genau der
Agentur-Workflow — „hier liegt das Briefing, leg deine Assets daneben".

- [x] Migration mit Datenübernahme
      (`2026_12_03_140000_create_links_table.php`), Tokens unverändert
- [x] **Alte Adressen bleiben gültig.** `/shares/{token}` und
      `/uploads/{token}` zeigen beide auf `PublicLinkController`; was erlaubt
      ist, entscheidet der Link, nicht die Route
- [x] `Link`-Modell ersetzt `ShareLink` und `ExternalUploadLink`
- [x] `LinkController` (Verwaltung) und `PublicLinkController` (öffentlich)
      ersetzen die beiden alten Controller — 841 Zeilen wurden zu zwei
      klarer getrennten Einheiten
- [x] Eine Tabelle statt zweier (`PondLinksTable.tsx`), ein Dialog für Anlegen
      und Bearbeiten (`LinkDialog.tsx`) mit Fähigkeits-Schaltern
- [x] Kombinierte öffentliche Ansicht: `public/show` blendet bei
      `can_upload` einen Upload-Bereich unter der Dateiliste ein
      (`PublicUploadSection.tsx`)
- [x] Mitgezogen: `DashboardController`, `SearchController`, `PondController`,
      `Pond`-Beziehungen, Routen, Übersetzungen de/en/nl

**Verifiziert:** Vor der Migration erzeugte Tokens antworten weiterhin mit 200
(Download, Upload, passwortgeschützt), Zähler und Ablaufdaten erhalten,
erfundener Token weiterhin 404. Kombinierter Link zeigt Dateiliste *und*
Upload-Bereich.

**Nachgezogen:** Die Suche filterte auf `user_id = auth()->id()` und fand
geteilte Ponds nicht. Die Regel „welche Ponds darf dieser Nutzer sehen" stand
inzwischen an drei Stellen; sie liegt jetzt als Scope `Pond::accessibleBy()`
an einer. `SearchController` und `PondController::index()` nutzen ihn —
letzteres kommt damit ohne die Dubletten-Behandlung aus, die drei getrennte
Abfragen nötig machten.

## Phase 3 — Pond-Sichtbarkeit — ERLEDIGT

Umgesetzt mit **zwei** statt drei Optionen. „Für mich" und „Für bestimmte
Personen" sind derselbe Mechanismus — ein privater Pond mit null oder mehr
Mitgliedern. Sie zu trennen hätte bedeutet, dass ein „nur für mich"-Pond
nachträglich nicht erweiterbar wäre.

| Auswahl | Umsetzung |
|---|---|
| Privat | `visibility = private` + `pond_collaborators` (Standard) |
| Ganzes Team | `visibility = team` + `team_permission` (read/write) |

- [x] `visibility` und `team_permission` auf `ponds`
      (`2026_12_03_130000_add_visibility_to_ponds_table.php`)
- [x] **Entschieden:** Team-Ponds geben standardmäßig `write` — ein Team-Pond
      ist ein gemeinsamer Arbeitsbereich. Per Häkchen auf Nur-Lesen umstellbar.
- [x] Auswahl im Anlege-Dialog (`ponds/index.tsx`) und im Bearbeiten-Dialog
      (`pond-detailed.tsx`), nachträglich änderbar
- [x] `PondPolicy` und `FilePolicy` werten `visibility` aus
- [x] `PondController::index()` listet Team-Ponds mit, ohne Dubletten
- [x] Übersetzungen de/en/nl

**Regel bei Überschneidung:** Ein ausdrücklicher Collaborator-Eintrag sticht das
Team-Recht. Wer auf einem nur lesenden Team-Pond als `write` eingetragen ist,
darf schreiben.

**Nur der Eigentümer** darf die Sichtbarkeit ändern — `update()` verwirft die
Felder für Write-Collaborators, die nur umbenennen dürfen.

**Collaborator-Sektion ist kontextabhängig:**

| Pond-Typ | Sektion |
|---|---|
| Privat | volle Liste mit „Hinzufügen" |
| Team + `write` | ausgeblendet, stattdessen Hinweis — jeder hat bereits vollen Zugriff, ein Eintrag gewährt nichts |
| Team + `read` | heißt „Ausnahmen", dient dem Vergeben von Schreibrecht an Einzelne; Dialog ist auf `write` vorbelegt |

Grund: Auf einem Team-Pond mit Schreibrecht las sich „No collaborators yet" wie
„niemand hat Zugriff" — das Gegenteil der Wahrheit.

---

## Phase 4 — Ordner — ERLEDIGT

Umgesetzt über eine Spalte `relative_path` auf `files`, nicht über eine
`folders`-Tabelle. Der **Speicherort bleibt flach** (`ponds/{id}/{hash}`) —
nur die logische Struktur wird mitgeführt. Damit bleiben Pfadlängen,
Sonderzeichen und Gross-/Kleinschreibung des Dateisystems aus dem Spiel.

- [x] Migration `2026_12_03_150000_add_relative_path_to_files_table.php`
- [x] Ordner-Upload per Drag & Drop (react-dropzone liefert `path`) und über
      einen eigenen Knopf „Ordner auswählen" (`webkitdirectory`)
- [x] Beide Upload-Pfade nehmen `paths[]` parallel zu den Dateien entgegen —
      Pond-Upload und öffentlicher Upload
- [x] Beide ZIP-Stellen nutzen `File::archivePath()` als Eintragsnamen
- [x] Dateiliste zeigt den Ordner über dem Dateinamen, in der Pond-Ansicht
      und auf der öffentlichen Seite
- [x] Übersetzungen de/en/nl

### Zip Slip — die sicherheitskritische Stelle

`relative_path` kommt vom Client und landet als Eintragsname im ZIP. Ein
Eintrag wie `../../.ssh/authorized_keys` würde beim Entpacken ausserhalb des
Zielordners schreiben. `File::sanitizeRelativePath()` entschärft das:
Backslashes vereinheitlicht, Steuerzeichen und Nullbytes entfernt, `.` und
`..` als Segmente **verworfen statt interpretiert**, Laufwerksbuchstaben raus,
Länge begrenzt.

Gegengetestet mit 15 Fällen (alle korrekt) und zusätzlich über die echte
Upload-Route:

```
paths[]="../../../../etc"          -> etc/
paths[]="..\..\Windows\System32" -> Windows/System32/
paths[]="/absolute/pfad"           -> absolute/pfad/
paths[]="normal/../../../ausbruch" -> normal/ausbruch/
```

Uploads werden nicht abgelehnt, sondern der Pfad entschärft.

### Phase 0.3 miterledigt

Die Namenskollision im ZIP ist behoben: Zwei Dateien `logo.png` in
verschiedenen Ordnern erscheinen jetzt als `assets/logos/logo.png` und
`assets/icons/logo.png` statt sich gegenseitig zu überschreiben. Verifiziert
in beiden ZIP-Pfaden — Pond-Download und öffentlicher Share.

### Ordner-Ansicht

Umschalter „Liste / Ordner" über der Dateitabelle, Wahl bleibt pro Browser
gespeichert. Die flache Liste bleibt Voreinstellung — man findet darin
schneller.

- [x] Breadcrumb und Durchklicken durch die Ebenen
- [x] „Eine Ebene höher"-Zeile, wie aus Dateimanagern gewohnt
- [x] Kontextmenü per Rechtsklick: Vorschau, Herunterladen, Löschen;
      bei Ordnern Öffnen
- [x] **Upload landet im geöffneten Ordner.** Wer in `assets/logos` steht und
      etwas hineinzieht, findet es dort — nicht in der Wurzel. Die Dropzone
      zeigt das Ziel an, damit es nicht geraten werden muss.

**Ordner als ZIP:** Beide `downloadZip`-Endpunkte nehmen `?folder=` entgegen
und packen nur diesen Teilbaum. Der gepackte Ordner wird dabei zur Wurzel des
Archivs. Der Parameter kommt vom Client und läuft durch dieselbe Bereinigung
wie beim Upload.

### Öffentliche Freigabeseite

- [x] Derselbe Umschalter „Liste / Ordner" — erscheint nur, wenn es
      überhaupt Ordner gibt
- [x] Ordner-ZIP per Knopf und Kontextmenü
- [x] **Dateivorschau nachgezogen.** Route `shares.previewFile` und das Feld
      `previewable` gab es längst, die Oberfläche hat sie nie benutzt. Jetzt
      mit Blättern zwischen allen vorschaufähigen Dateien.

Die Baum-Ableitung liegt in `resources/js/hooks/use-folder-tree.ts` und wird
von interner und öffentlicher Ansicht geteilt, statt zweimal zu existieren.

**Noch offen:** Dateien und Ordner verschieben. Wäre vergleichsweise billig,
weil `relative_path` nur ein String ist — eine Datei verschieben ist ein
Feld-Update, einen Ordner verschieben ein Präfix-Update über mehrere Zeilen.
Mit einem echten `parent_id`-Baum wäre das deutlich aufwendiger.

**Bewusst nicht umgesetzt:** leere Ordner anlegen. Ohne Datei gibt es im
flachen Modell nichts, woran ein Ordner hängen könnte — das bräuchte die
`folders`-Tabelle.

## Phase 5 — Chunked / Resumable Upload — ERLEDIGT

Selbst gebaut, ohne Bibliothek — 984 Zeilen über sieben Dateien. tus wäre die
Alternative gewesen, verlangt aber `PATCH` plus eigene Header durch Apache und
jeden Reverse Proxy, einen Cache-Backend für die Upload-Zustände, und die
Verzahnung mit Quota, ClamAV und `relative_path` hätte man trotzdem selbst
schreiben müssen.

**Ablauf:** Datei wird in 5-MB-Stücke geschnitten, der Server hängt sie an eine
Teildatei. Der Server ist die einzige Quelle der Wahrheit für den Offset;
weicht der Client ab, antwortet er mit 409 und nennt den richtigen Wert. Ein
doppelt gesendetes Stück kann deshalb nichts kaputt machen.

- [x] `upload_sessions` + `UploadSession`
- [x] `ChunkedUploadService` (begin / append / finish)
- [x] `ChunkedUploadController` für beide Wege — intern und über Links
- [x] `resources/js/lib/chunked-upload.ts` im Frontend
- [x] **Quota doppelt geprüft:** beim Start gegen die behauptete, beim
      Abschluss gegen die tatsächliche Grösse. Laufende Sitzungen desselben
      Eigentümers zählen mit, sonst liessen sich parallele Uploads starten,
      die zusammen das Kontingent sprengen
- [x] **ClamAV erst nach dem Zusammensetzen** — ein halbes Archiv sagt nichts
      über seinen Inhalt
- [x] **Cleanup:** `uploads:prune`, stündlich; entfernt abgelaufene Sitzungen
      und Teildateien ohne Sitzung
- [x] **Beide Upload-Pfade** umgestellt
- [x] Grössenlimit als `SystemSetting::maxUploadBytes()` statt aus `ini_get()`

### Der eigentliche Gewinn

Jede Anfrage trägt nur noch 5 MB. `upload_max_filesize`, `post_max_size` und
die Body-Limits von Apache und Reverse Proxy sind für die **Gesamtgrösse**
damit nicht mehr zuständig. Belegt durch eine 3,07-GB-ISO, die vollständig
durchlief.

### Verhalten bei Netzausfall

Verifiziert gegen echte Verbindungsabbrüche (Chunk-Anfragen als Netzfehler
abgewürgt): Der Fortschrittsbalken bleibt stehen, die Oberfläche zeigt
„Wiederholung", und sobald die Verbindung zurück ist, werden **nur die
fehlenden Bytes** übertragen.

**Dabei behobener Fehler:** Die Offset-Abfrage nach einem Netzfehler ist selbst
ein Netzaufruf. Ihr Scheitern wurde ursprünglich nicht abgefangen und hätte den
gesamten Upload beendet — also genau das, was die stückweise Übertragung
verhindern soll. Sie ist jetzt hartnäckig und wartet bei `navigator.onLine ===
false` auf das `online`-Ereignis, statt Versuche zu verbrennen.

### Warnung beim Schliessen des Tabs

`useUnloadWarning` warnt, solange etwas läuft. Verifiziert, dass sie im
Ruhezustand **nicht** aktiv ist, während des Uploads schon, und danach wieder
verschwindet.

Es ist bewusst eine **Warnung, keine Sperre**: Browser lassen weder zu, das
Schliessen zu verhindern, noch den Dialogtext zu bestimmen.

**Zwei Fehler in der ersten Fassung:**

- `event.returnValue = ''` gesetzt. Die Spezifikation löst den Dialog nur
  aus, wenn `returnValue` **nicht** der leere String ist — es war also
  ausgerechnet der Wert für „nicht nachfragen". Korrekt ist ein nicht-leerer
  Wert für Browser vor Chrome/Edge 119.
- `return ''` am Ende des Handlers. Was ein `beforeunload`-Handler
  zurückgibt, schreibt der Browser erneut in `returnValue` — damit wurde das
  vorangegangene `preventDefault()` wieder aufgehoben.

**Lücke, die dabei auffiel:** Inertia-Navigation löst `beforeunload` gar nicht
aus. Ein Klick auf „Meine Ponds" während des Uploads beendete ihn kommentarlos.
Der Hook hängt sich deshalb zusätzlich an `router.on('before')` und fragt dort
nach. Im Alltag ist das der häufigere Fall.

### Bekannte Grenze

Tab schliessen heisst: Upload verloren. Der Browser vergisst dabei das
`File`-Objekt, und Dateiinhalte lassen sich über einen Neuladevorgang hinweg
nicht aufbewahren. Serverseitig bleibt die Teildatei 24 Stunden liegen.

Für echtes Fortsetzen nach Tab-Neustart bräuchte es: Token in `localStorage`,
Erkennung beim Laden, und den Nutzer die **Datei erneut auswählen** lassen —
der Offset käme dann vom Server. Noch nicht gebaut.

## Phase 6 — Benutzer & Empfänger

**Entschieden: Empfänger bekommen keine Konten.**

Begründung: Identifizierung („wer war das?") und Authentifizierung („darf der
rein?") sind trennbar. Für den Normalfall reicht Identifizierung. Konten für
Empfänger würden das stärkste Verkaufsargument zerstören, Reibung im
schlechtesten Moment erzeugen, Passwort-Resets für Nicht-Nutzer bedeuten und
personenbezogene Daten von Nicht-Kunden dauerhaft speichern — heikel für ein
Produkt, dessen Argument DSGVO-Konformität ist.

**Das Muster existiert schon:** `ExternalUploadLinkController::storeUploaderName`
(Zeile 283-294) fragt externe Uploader nach ihrem Namen und legt ihn in der
Session ab; `File.uploaded_by` hält ihn fest. Nur eben als unverifizierter
Freitext.

### 6.1 E-Mail statt Name bei Uploadern — VERWORFEN

Ursprünglich geplant, vom Auftraggeber als nicht benötigt eingestuft. Die
Zuordnung über `uploaded_by` als Freitext bleibt wie sie ist.

Die Zuordnung, auf die es ankommt, entsteht stattdessen über 6.2: Wer einen
persönlichen Link bekommt, ist durch den Token bereits identifiziert.

### 6.2 Ein Link, mehrere Empfänger-Tokens

Wenn bekannt ist, an wen geschickt wird: eine Link-Konfiguration, N
Empfänger-Tokens. Jede Adresse bekommt ihre eigene URL.

Liefert ohne jedes Konto:

- Zuordnung ohne Formular — niemand kann etwas Falsches eintippen
- Widerruf pro Person, ohne die anderen zu brechen
- Sichtbarkeit: wer hat geöffnet, wer nicht

- [ ] Empfänger-Tokens an der Link-Konfiguration (setzt Phase 2 voraus)
- [ ] **Pro Link umschaltbar:** „offener Link" vs. „persönliche Links".
      Persönliche Links brechen das Weiterleiten an Kolleginnen — je nach
      Situation Feature oder Ärgernis, also Entscheidung des Nutzers

### 6.3 Gast-Rolle — später

Für wiederkehrende externe Partner (freie Grafikerin, fester
Kundenansprechpartner). `RolesSeeder` kennt heute nur `admin` und
`default_user`.

- [ ] `guest`-Rolle: Konto ja, aber kein eigener Speicherplatz, keine eigenen
      Ponds, nur Zugriff über `PondCollaborator`

**Bewusst zurückgestellt**, bis jemand konkret sagt „ich will mich anmelden
können". Vorher wäre es Komplexität für ein unbestätigtes Bedürfnis.

### Die drei Stufen

| Stufe | Konto | Wofür |
|---|---|---|
| Mitglied | ja, voll | Team |
| Gast | ja, eingeschränkt | wiederkehrende Partner |
| **Empfänger** | **nein** | **der Normalfall** |

Stufe 3 ist der Standard und bleibt es. Stufe 2 ist Komfort für Vielnutzer —
niemand wird dorthin gedrängt.

### 6.4 Speicherkontingent — ERLEDIGT

**Befund:** `quota_bytes` war `unsignedBigInteger` mit Default 0, und die
Prüfung lautete `$used + $new > $quota`. Bei 0 war damit **jeder** Upload
abgelehnt — „kein Limit" liess sich gar nicht ausdrücken.

- [x] `quota_bytes` nullable, **NULL = unbegrenzt**
      (`2026_12_03_170000_make_quota_bytes_nullable.php`)
- [x] `User::canStore()` als einzige Stelle, an der entschieden wird; dazu
      `hasQuotaLimit()`, `QuotaRemaining()` und `quotaPercent()` auf NULL
      vorbereitet
- [x] Beide Upload-Pfade nutzen `canStore()`
- [x] In der Benutzerverwaltung bedeutet **0 GB = unbegrenzt**

#### Steuerung über die Umgebung

`DEFAULT_USER_QUOTA_GB` in `.env` und `docker-compose.yml`:

```
DEFAULT_USER_QUOTA_GB=0     # unbegrenzt für alle ohne eigenen Wert
DEFAULT_USER_QUOTA_GB=50    # 50 GB je Nutzer
```

Damit lässt sich eine Installation beim Anlegen des Portainer-Stacks
vorkonfigurieren, ohne dass jemand sich erst anmelden muss.

**Rangfolge:** Ein im Admin-Bereich gesetzter Wert hat Vorrang, sonst gilt die
Umgebung. Dafür musste der `SystemSettingsSeeder` angepasst werden — er
belegte `default_quota_bytes` mit 5 GB vor und hätte die Umgebungsvariable bei
jeder frischen Installation stillschweigend ausgehebelt.

Verifiziert: `0 → NULL (unbegrenzt)`, `50 → 50 GB`, `200 → 200 GB`, und ein
gesetzter Admin-Wert sticht die Umgebung.

**Nebenbei:** `usedQuota()` zählt mit `withTrashed()` — der Papierkorb belegt
Kontingent. Richtig so, sollte aber in der Oberfläche sichtbar sein, sonst
wundern sich Nutzer, warum Löschen keinen Platz schafft. Noch offen.

### 6.2 Empfänger mit eigenem Link + Mailversand — ERLEDIGT

Trägt man an einem Link Adressen ein, bekommt **jede ihre eigene URL**. Alle
zeigen auf denselben Pond; die persönlichen tragen zusätzlich die Zuordnung.

- [x] `link_recipients` mit eigenem Token je Adresse
- [x] `PublicLinkController` löst beide Token-Arten auf
- [x] **Variante A:** Der allgemeine Link bleibt daneben gültig
- [x] Zugriff wird je Empfänger festgehalten (`open_count`, `last_opened_at`)
- [x] Entfernte Empfänger werden **gesperrt statt gelöscht** — so bleibt
      nachvollziehbar, wer den Link hatte
- [x] `LinkInvitation` und `LinkPassword` als getrennte Mailables, beide
      über die Queue
- [x] Oberfläche: Empfängerfeld im Link-Dialog, Spalte in der Tabelle
- [x] Passwort-Generator, Klartext-Anzeige, Kopieren, Pflicht-Stern

#### Die Trennung von Link und Passwort

Verifiziert am Maillog:

```
EINLADUNG   Link: JA     Passwort: NEIN
PASSWORT    Link: NEIN   Passwort: JA
```

Die Passwort-Mail nennt bewusst nicht einmal die Adresse des Links, nur den
Pond-Namen zur Zuordnung.

**Grenze:** Beide Mails gehen an dieselbe Adresse. Gegen jemanden, der das
Postfach kontrolliert, hilft die Trennung nicht — wohl aber gegen
versehentliches Weiterleiten. Ein wirklich getrennter Kanal wäre SMS.

**Folge aus dem Hashing:** Das Passwort lässt sich nur im Moment des Setzens
verschicken. Es gibt einen „erneut senden"-Endpunkt für die Einladung, der
ausdrücklich meldet, dass das Passwort nicht dabei ist.

#### Namensabfrage bleibt — auch bei persönlichen Links

Erste Fassung übersprang sie, weil der Empfänger ja bekannt ist. Das bricht
beim Weiterleiten: Die Kollegin lädt hoch, und es steht der Name des
ursprünglichen Empfängers dran — falsch, und unbemerkt.

Jetzt wird immer gefragt, nur mit vorausgefülltem Namen und dem Hinweis
„Lädst du für jemand anderen hoch, trag bitte den passenden Namen ein."

#### Behoben: Bearbeiten verlangte ein neues Passwort

Bei aktiver Passwortpflicht galt `required` auch im Bearbeiten-Dialog — man
hätte bei jeder Namenskorrektur das Passwort neu eintippen müssen, und da es
nur als Hash vorliegt, hätte man es nicht einmal nachschlagen können. Die
Pflicht greift jetzt nur beim Anlegen oder wenn noch keines gesetzt ist.
Entfernen bleibt bei aktiver Pflicht serverseitig gesperrt.

#### Mailversand

- [x] Texte in de/nl übersetzt (`lang/de.json`, `lang/nl.json`, je 42 Einträge)
- [x] **Sprache beim Versand gesetzt.** Ohne `->locale()` liefen die Mails in
      der Sprache des Queue-Workers, die mit niemandem etwas zu tun hat. Der
      Empfänger hat kein Konto, also dient die Sprache dessen, der teilt, als
      bester verfügbarer Anhaltspunkt.
- [x] **Testmail-Funktion** unter *Einstellungen → Systemverwaltung*.
      Bewusst synchron, mit durchgereichter Fehlermeldung:

      ```
      Sending failed: Connection could not be established with host
      "gibtesnicht.invalid:2525" …
      ```

      Ohne sie bliebe eine falsche SMTP-Konfiguration unsichtbar — Einladungen
      laufen über die Queue und scheitern dort still.

- [x] **Flash-Meldungen werden überhaupt erst durchgereicht.** 16 Controller
      setzen `->with('success', …)` beziehungsweise `->with('error', …)`,
      aber `HandleInertiaRequests` teilte sie nie mit dem Frontend. Nichts
      davon erreichte die Oberfläche.

#### Betrieb

`MAIL_*` muss sowohl beim `app`- als auch beim `queue`-Container stehen —
versendet wird vom Worker. Dazu `APP_URL`, sonst zeigen die Links in den
Mails auf localhost. In `docker-compose.yml` und README ergänzt.

### 6.5 Auth-Provider: Google Workspace ergänzen — ZURÜCKGESTELLT

Vom Auftraggeber vorerst verschoben. Die Einrichtungsanleitung für die
Google-Seite liegt bereits unter `docs/GOOGLE-WORKSPACE-SETUP.md`; der
Code-Umbau steht noch aus.

SSO und lokale Anmeldung schließen sich nicht aus — Fortify kann beides
parallel. Gast-Konten per E-Mail funktionieren also unabhängig davon, welche
SSO-Provider aktiv sind.

**Google ist weniger Arbeit als Azure war:** `google` ist ein
First-Party-Socialite-Treiber, braucht also kein Zusatzpaket.
`laravel/socialite ^5.24` ist bereits Abhängigkeit.

**Problem: die Implementierung ist auf Azure festverdrahtet.**

- `SocialAuthController::redirectAzure()` / `callbackAzure()` — Provider im
  Methodennamen
- `'provider' => 'azure'` als Literal (Zeilen 48, 57)
- Routen `/auth/azure/redirect` und `/auth/azure/callback`
  (`routes/web.php:43-47`) — Provider im Pfad
- `storeMicrosoftAvatar()` ist Graph-spezifisch

Google per Copy-Paste als `redirectGoogle()` / `callbackGoogle()` anzuhängen
wäre **derselbe Fehler wie bei den zwei Link-Typen**: zwei fast identische
Codepfade, die künftig gemeinsam gepflegt werden müssen.

- [ ] Auf `redirect(string $provider)` / `callback(string $provider)`
      verallgemeinern, Provider-Liste aus `config/services.php`
- [ ] Routen zu `/auth/{provider}/redirect` und `/auth/{provider}/callback`,
      Provider gegen eine Whitelist validieren
- [ ] Avatar-Abruf pro Provider austauschbar machen
- [ ] `google`-Block in `config/services.php` analog zu `azure`, inkl.
      `active`-Flag

**Zwei Entscheidungen, die dabei anstehen:**

- [ ] **`User.provider` ist Singular** — ein Provider pro Konto. Wer sich per
      Google registriert hat, kann sich nicht zusätzlich per Azure anmelden.
      Für den Normalfall in Ordnung; falls Mischbetrieb nötig wird, braucht es
      eine `user_identities`-Tabelle (n:1 zu `users`)
- [ ] **`AllowedEmailDomain`** whitelistet heute Azure-Domains. Mit mehreren
      Providern: global lassen oder pro Provider?

**Sicherheitshinweis — wichtig:** `SocialAuthController.php:55-58` hängt einen
Social-Login an ein bestehendes Konto, sobald `! $user->provider_id` gilt —
also allein anhand der E-Mail-Adresse. Das ist ein bekannter
Account-Takeover-Vektor, **wenn der Provider die Adresse nicht verifiziert
hat**. Google und Azure tun das, deshalb ist es hier vertretbar — aber es
sollte eine bewusste Entscheidung sein und explizit gegen das
`email_verified`-Flag des Providers prüfen, statt es anzunehmen. Spätestens
beim Hinzufügen weiterer Provider wird das relevant.

**Zu den Gast-Konten:** Für die würde ich *kein* Passwort vergeben, sondern
einen Einladungs-Link mit Token (Magic Link). Spart Passwort-Resets für Leute,
die sich alle paar Monate einmal anmelden — und `resources/views/emails/
user-invitation.blade.php` existiert bereits.

---

## Phase 7 — Docker & Verteilung — ERLEDIGT

Ziel war: Portainer-One-Click, **ein** Reverse-Proxy-Eintrag, einfache
Upgrades. Alle drei stehen. Der komplette Stack wurde lokal gebaut und
durchgetestet — Login, Upload (klassisch und stückweise), Download, ZIP,
WebSocket, Warteschlange, Neustart mit erhaltenen Daten.

**Für den Betreiber bleibt genau eine Pflichtvariable: `APP_URL`.**

### 7.1 Reverb von Build- auf Laufzeit — ERLEDIGT

Das war das eigentliche Architekturproblem: `VITE_REVERB_*` landete beim
`npm run build` fest im JS-Bundle. Jede Installation mit eigener Domain hätte
ein eigenes Image gebraucht — ein öffentliches Image war damit unmöglich.

- `app/Support/BroadcastClientConfig.php` ermittelt die Verbindungsdaten zur
  Laufzeit aus `APP_URL`, inklusive eines dort angegebenen Ports.
- `resources/views/app.blade.php` liefert sie als `<meta>`-Tags aus.
- `resources/js/app.tsx` liest sie und ruft `configureEcho` nur, wenn ein
  Schlüssel vorhanden ist — sonst bleibt der Verbindungsversuch aus, statt
  im Hintergrund endlos zu wiederholen.
- `resources/js/bootstrap.ts` enthielt eine zweite, tote `configureEcho` —
  geleert.

### 7.2 Ein Reverse-Proxy-Eintrag — ERLEDIGT

- nginx leitet `/app` intern an `reverb:8080` weiter. Nach aussen führt nur
  noch Port 80.
- Der Name wird über eine nginx-Variable plus `resolver 127.0.0.11`
  aufgelöst, also **erst beim Zugriff**. Stünde er direkt im `proxy_pass`,
  würde nginx beim Start auflösen und gar nicht hochfahren, solange der
  reverb-Container fehlt — der Webserver hinge an einem optionalen Dienst.
- ClamAV hat keinen Host-Port mehr und ist nur im Stack-Netz erreichbar.
- Verifiziert: `HTTP/1.1 101 Switching Protocols` durch nginx hindurch.

### 7.3 Portainer-Tauglichkeit — ERLEDIGT

- Image: `ghcr.io/jan-grie/pondshare` statt der privaten Registry.
- Alle Werte als `${VAR}`-Platzhalter; Portainer baut daraus sein
  Eingabeformular. Keine Literale mehr im YAML.
- `container_name:` entfernt — zwei Stacks auf einem Host sind jetzt möglich.
- `APP_KEY` und die Reverb-Zugangsdaten werden beim ersten Start erzeugt und
  im storage-Volume gesichert.
- ClamAV hängt an `profiles: ["clamav"]` und startet nur auf Wunsch. Rund
  ein Gigabyte Arbeitsspeicher soll niemand zahlen, der es nicht braucht.

### 7.4 Upgradepfad — ERLEDIGT

- **`app_code`-Volume aufgelöst.** Der Code steckt unveränderlich im Image,
  nur `storage/` liegt im Volume. Damit verschwindet das Problem, dass
  gelöschte Dateien einer alten Version für immer liegenblieben.
- Ein Image für alle vier Rollen, das Kommando entscheidet
  (`docker/role.sh`). Keine Versionsabweichung zwischen den Rollen möglich.
- `.github/workflows/docker.yml` baut Multi-Arch nach GHCR, mit
  versionierten Tags und `latest` nur vom Standardzweig.
- Healthcheck an Postgres, `depends_on: service_healthy` überall. `queue`,
  `reverb` und `scheduler` warten auf `app`.

### Unterwegs gefundene und behobene Fehler

Diese standen nicht auf der Liste, hätten den Docker-Betrieb aber kaputt
gemacht:

1. **`public/hot` landete im Image.** Die Datei ist der Schalter des
   Vite-Entwicklungsservers. War sie beim Bauen da, lud die ausgelieferte
   Seite alle Skripte von `localhost:5173` — im Browser eine weisse Seite.
   Steht jetzt in `.dockerignore`.

2. **Wayfinder-Dateien fehlten im CI-Build.** `resources/js/actions` und
   `resources/js/routes` sind gitignoriert, das Frontend-Image war aber ein
   reines node-Image. Der Vite-Plugin ruft `php artisan wayfinder:generate`
   auf — ohne PHP wäre jeder GitHub-Build gescheitert. Die Build-Stufe
   basiert jetzt auf `php:8.3-cli-alpine` mit nachinstalliertem node.

3. **php-fpm löscht die Umgebung.** Voreinstellung ist `clear_env = yes` —
   von allem, was Docker setzt, kam in PHP nichts an. Die Konfiguration
   überlebte das nur, weil der Einstiegspunkt sie per `config:cache`
   wegschreibt; jeder `env()`-Aufruf ausserhalb von `config/` bekam null.
   `docker/php/fpm-pool.conf` setzt `clear_env = no`.

4. **`APP_ENV=production` erzwang bedingungslos HTTPS.** Wer den Stack
   zuerst ohne Reverse Proxy ausprobiert — der normale erste Schritt —
   bekam eine unbenutzbare Anwendung. Richtet sich jetzt nach `APP_URL`.

5. **`TRUSTED_PROXIES` wurde nirgends ausgewertet.** Hinter einem Reverse
   Proxy baute Laravel damit `http://`-Links in Mails und Freigaben, die
   der Browser auf einer HTTPS-Seite blockiert. In `bootstrap/app.php`
   verdrahtet — bewusst ohne Voreinstellung, denn wer den Kopfzeilen ohne
   Proxy traut, lässt Besucher ihre eigene Herkunft behaupten.

6. **nginx: „upstream sent too big header" → 502.** Der voreingestellte
   4-KB-Puffer für Antwortköpfe reicht nicht für eine angemeldete Sitzung
   mit Inertia-Kopfzeilen und mehreren Set-Cookie-Zeilen. Besonders
   unangenehm, weil der Fehler erst auftritt, wenn die Sitzung gewachsen
   ist. Auf 32 KB gesetzt.

7. **Vier Container, vier verschiedene APP_KEYs.** Sie starten gleichzeitig
   und hätten jeder einen eigenen erzeugt — der Warteschlangen-Arbeiter
   könnte dann nicht entschlüsseln, was der Webserver gespeichert hat.
   Gelöst über `ln`, das eine Datei nur anlegt, wenn der Name frei ist, und
   das in einem untrennbaren Schritt.

8. **Vier Container migrierten parallel.** Laravel sperrt Migrationen nicht
   gegeneinander ab. Übernimmt jetzt nur noch `app`.

9. **Ohne ClamAV bekam jede Datei `scan_status = failed`.** Der Scan-Job
   wurde bedingungslos abgeschickt, niemand prüfte `clamav.enabled`. In der
   Oberfläche las sich das wie ein Defekt, obwohl nur kein Scanner
   eingerichtet war. Neuer Zustand `skipped`
   (`2026_12_03_190000_allow_skipped_scan_status.php`), eigenes gedämpftes
   Symbol, und `clamav:rescan-failed` holt die übersprungenen Dateien nach,
   wenn später ein Scanner dazukommt.

10. **`env('APP_URL')` in `PondController:69`** hätte unter `config:cache`
    null geliefert. Auf `config('app.url')` umgestellt.

### Offen

- [ ] Die GitHub Action muss einmal laufen. Danach das Paket unter
      **Repository → Packages** von Hand auf *public* stellen — GHCR legt
      es zunächst privat an.
- [ ] S3 bleibt ausstehend, siehe Hinweis in `config/pondshare.php`: Neun
      Stellen brauchen einen echten Dateipfad (Zusammensetzen der
      Upload-Stücke, ZIP-Erzeugung, Virenscan). Der Schalter ist
      vorbereitet, die Umsetzung nicht.

### Dokumentation

Die Anleitung liegt als Docusaurus-Seite im privaten Repo
**Jan-Grie/pondshare-docs** (Quellen unter `~/Projekte/pondshare-docs`).
Sie deckt Einrichtung, Betrieb und Bedienung ab und enthält eine Kopie der
Compose-Datei zum Einfügen in Portainer. Ein Deploy-Workflow fehlt noch.

:::warning
Die Compose-Datei steht dort als Kopie. Ändert sie sich hier, muss sie in
`docs/installation/portainer.md` nachgezogen werden — bislang von Hand.
:::

---

## Phase 8 — Outlook Add-in

Setzt Phase 5 voraus. Größter Hebel für die Adoption, weil es den einzigen
Moment trifft, in dem jemand über Dateiaustausch nachdenkt: wenn Outlook die
Mail verweigert.

**Bausteine sind vorhanden und dokumentiert:**

- `OnMessageAttachmentsChanged` (Requirement Set **1.11**) — feuert beim
  Anhängen, liefert Metadaten inkl. Größe
- `OnMessageSend` / Smart Alerts (**1.12**) — kann Versand blockieren,
  `event.completed({ allowEvent: false })`
- `removeAttachmentAsync` + `body.prependAsync` für Anhang raus, Link rein

**Der Knackpunkt:** `getAttachmentContentAsync` ist auf 25 MB begrenzt (Outlook
Web / neues Outlook, vor Base64) bzw. am Exchange-Limit — funktioniert
ausgerechnet im Zielfall nicht.

**Weg A (MVP):** Taskpane mit Dateiauswahl, Nutzer wählt die Datei von der
Platte, Upload direkt nach Pondshare. Kein Graph, kein Admin-Consent,
funktioniert auch ohne Exchange Online. Nachteil: Datei zweimal auswählen.

**Weg B (Ausbau):** `item.saveAsync()` → Entwurfs-ID → Pondshare holt den Anhang
serverseitig per Microsoft Graph (`/me/messages/{id}/attachments/{id}/$value`).
Keine Größenbegrenzung. Passt zum vorhandenen Azure-Setup
(`socialiteproviders/microsoft-azure`, `AllowedEmailDomain`). Kostet
`Mail.ReadWrite` + Admin-Consent.

**Was in Pondshare fehlt:** Laut `CLAUDE.md` gibt es *keine separate API* —
Controller geben Inertia-Responses zurück. Das Add-in braucht eine schlanke
tokenauthentifizierte JSON-Oberfläche: Pond anlegen, Datei hochladen,
Link erzeugen. Die Domänenobjekte existieren alle.

- [ ] Token-API in Pondshare
- [ ] Add-in als Taskpane, Weg A
- [ ] Später: Graph-Integration und Smart Alerts

**Vier Stolpersteine:**

1. **Exchange on-premises unterstützt nur Requirement Set 1.5.** 1.11 und 1.12
   brauchen damit **Exchange Online** — das Add-in erreicht nur M365-Kunden
2. Event-basierte Add-ins laufen **nur bei Admin-Deployment**; jede
   Manifest-Änderung braucht erneut Admin-Consent
3. Send Mode *block* schließt den Marketplace aus (nur *prompt user* /
   *soft block* bestehen die Validierung)
4. In Event-Handlern gesperrt: `displayDialogAsync`, `messageParent`,
   `Office.context.auth.getAccessToken` — SSO nur über `OfficeRuntime.auth`.
   In klassischem Outlook zusätzlich: keine Imports, alles in eine JS-Datei

---

## Später / Nicht dringend

### Laravel 13

Laravel 12 ist seit **13. August 2026** aus dem Bug-Fix-Support, Security-Fixes
laufen bis **24. Februar 2027**. Aktuell: `v12.41.1`.

Offizielle Upgrade-Schätzung: 10 Minuten. Die Breaking Changes treffen den Code
kaum — keine `VerifyCsrfToken`-Referenzen, keine `QueueBusy`/`JobAttempted`-
Listener, keine `upsert()`-Aufrufe.

- [ ] PHP `^8.2` → `^8.3`, auch im `docker/Dockerfile` (heute
      `php:8.2-fpm-alpine`)
- [ ] Pest 3.8 → 4.0 inkl. PHPUnit 12 — zeitintensivster Teil, löst 0.4
- [ ] `laravel/tinker` → `^3.0`
- [ ] Paket-Kompatibilität: `laravel/fortify` ✅ (`^12.0|^13.0`),
      `cjmellor/browser-sessions` ✅, `xenolope/quahog` ✅ (kein Laravel-Bezug).
      **Ungeprüft:** `laravel/reverb`, `inertiajs/inertia-laravel`,
      `laravel/socialite`, `socialiteproviders/microsoft-azure`,
      `laravel/wayfinder` (`^0.1.9`, pre-1.0 — hier am ehesten Reibung erwarten)
- [ ] Session-`serialization` auf `json` invalidiert **alle aktiven Sessions** —
      bewusst planen oder auf `php` lassen

### Passkeys — geht schon heute

Fortify ist **separat versioniert** und läuft auf Laravel 12 *und* 13
(`illuminate/support: ^12.0|^13.0`). Passkeys/WebAuthn kamen in Fortify
~1.37.1; das Projekt ist auf **v1.32.1**.

→ `composer update laravel/fortify` holt Passkeys **ohne Framework-Upgrade**.

- [ ] Fortify aktualisieren
- [ ] `Features::passkeys()` in `config/fortify.php` ergänzen (dort stehen heute
      nur `registration`, `resetPasswords`, `emailVerification`,
      `twoFactorAuthentication`)
- [ ] Passkey-UI selbst bauen — die beworbene Oberfläche steckt in den
      offiziellen Starter Kits, Pondshare hat ein eigenes Frontend

---

## Offene Entscheidungen

- [ ] „Für alle"-Ponds: nur lesen oder auch schreiben? (Phase 3)
- [ ] Persönliche Links als Default oder als Option? (Phase 6.2)
- [ ] Mehrere Provider pro Konto nötig? (Phase 6.5 — entscheidet über
      `user_identities`-Tabelle)
- [ ] `AllowedEmailDomain` global oder pro Provider? (Phase 6.5)
- [ ] Zielgruppe on-prem vs. Microsoft 365 — bestimmt, wie viel das Outlook
      Add-in wert ist (Phase 8)
- [x] Öffentliches Registry: GHCR (`ghcr.io/jan-grie/pondshare`), Phase 7.3
