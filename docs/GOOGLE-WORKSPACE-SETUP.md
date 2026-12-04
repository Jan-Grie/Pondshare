# Google Workspace als Anmeldeverfahren einrichten

Was du am Ende brauchst — nur diese drei Werte:

```
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=https://example.com/auth/google/callback
```

Alles Weitere unten ist der Weg dorthin.

---

## 1. Projekt in der Google Cloud Console

Die Anmeldung läuft über Google Cloud, auch wenn es nur um Workspace-Konten
geht. Ein kostenloses Projekt genügt — es entstehen keine Kosten, solange nur
angemeldet wird.

1. [console.cloud.google.com](https://console.cloud.google.com) öffnen, mit
   einem **Workspace-Administratorkonto** anmelden
2. Oben in der Projektauswahl → **Neues Projekt**
3. Name z. B. `Pondshare`, Organisation auf eure Workspace-Domain setzen
4. Anlegen und anschließend oben als aktives Projekt auswählen

> Die Organisation ist wichtig: Nur in einem Projekt unterhalb eurer
> Organisation lässt sich der Zugriff später auf interne Konten beschränken.

---

## 2. Zustimmungsbildschirm

Zu finden unter **APIs & Dienste → OAuth-Zustimmungsbildschirm**
(in neueren Oberflächen: **Google Auth Platform → Branding**).

1. Nutzertyp: **Intern**

   Das ist der entscheidende Punkt. „Intern" heißt: Nur Konten eurer
   Workspace-Domain können sich anmelden, und ihr braucht **keine
   Überprüfung durch Google**. Bei „Extern" müsstet ihr einen
   Verifizierungsprozess durchlaufen, der Wochen dauern kann.

   Die Auswahl erscheint nur, wenn das Projekt unter eurer Organisation
   liegt. Fehlt sie, stimmt Schritt 1.3 nicht.

2. Ausfüllen:
   - **App-Name** — erscheint im Anmeldedialog, also z. B. `Pondshare`
   - **Support-E-Mail** — eine Adresse eurer Domain
   - **App-Logo** (optional) — erscheint ebenfalls im Dialog
   - **Autorisierte Domain** — `example.com`
   - **Kontakt-E-Mail des Entwicklers**

3. Berechtigungen hinzufügen — es reichen diese drei:

   ```
   openid
   .../auth/userinfo.email
   .../auth/userinfo.profile
   ```

   Mehr braucht Pondshare nicht. Alles darüber hinaus würde den Dialog
   abschreckender machen, ohne Nutzen.

---

## 3. OAuth-Client anlegen

Unter **APIs & Dienste → Anmeldedaten** → **Anmeldedaten erstellen** →
**OAuth-Client-ID**.

1. Anwendungstyp: **Webanwendung**
2. Name: z. B. `Pondshare Web`
3. **Autorisierte Weiterleitungs-URIs** — hier die Adresse eintragen, unter
   der Pondshare erreichbar ist, plus `/auth/google/callback`:

   ```
   https://pondshare.example.com/auth/google/callback
   ```

   Für lokale Tests zusätzlich:

   ```
   http://127.0.0.1:8000/auth/google/callback
   ```

   **Exakt, inklusive Protokoll und ohne abschließenden Schrägstrich.**
   Google vergleicht zeichengenau; `http` statt `https` oder `www.` davor
   führt zu `redirect_uri_mismatch`.

4. Erstellen → Google zeigt **Client-ID** und **Client-Schlüssel**

   Den Schlüssel gleich sichern. Er lässt sich später zwar neu erzeugen,
   aber nicht erneut anzeigen.

---

## 4. Werte eintragen

In die `.env` — oder, beim Portainer-Stack, in die Umgebungsvariablen:

```
GOOGLE_CLIENT_ID=123456789-abcdef.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-...
GOOGLE_REDIRECT_URI=https://pondshare.example.com/auth/google/callback
```

Einen Schalter `GOOGLE_ACTIVE` gibt es nicht: Sind alle drei Werte gesetzt,
erscheint der Knopf auf der Anmeldeseite — sonst nicht, und die Adressen
unter `/auth/google/` antworten mit 404.

Optional, wenn ihr mehrere Domains habt und nur eine zulassen wollt:

```
GOOGLE_HOSTED_DOMAIN=example.com
```

Damit zeigt Google von vornherein nur Konten dieser Domain zur Auswahl an.
Pondshare prüft es zusätzlich serverseitig — der Parameter allein ist keine
Absicherung, weil er vom Client manipulierbar wäre.

---

## 5. Wer sich anmelden darf

Zwei Ebenen, die unabhängig voneinander wirken:

**Google-Seite:** Nutzertyp „Intern" lässt nur Konten eurer Workspace-Domain
zum Anmeldedialog zu.

**Pondshare-Seite:** Unter *Einstellungen → Systemverwaltung* lassen sich
erlaubte E-Mail-Domains hinterlegen (`AllowedEmailDomain`). Das greift
zusätzlich und ist die Stelle, an der ihr etwa Subunternehmer-Domains
freischaltet, die nicht in eurem Workspace liegen.

Beides wirkt nur auf **neue** Konten. Wer schon eines hat, meldet sich
weiterhin an — sonst sperrte eine nachträglich enger gezogene Regel
bestehende Nutzer aus.

Ist die Registrierung in der Systemverwaltung abgeschaltet, legt auch Google
keine neuen Konten mehr an. Dann kommt nur hinein, wer schon eines hat.

---

## 6. Ersten Zugang über Google aufbauen

Normalerweise legt die Einrichtung einen Admin mit Passwort an. Wer die
Installation ausschliesslich über Google betreibt, will den gar nicht:

```
SSO_BOOTSTRAP_ADMIN=true
```

Dann erzeugt die Einrichtung keinen Admin, und die **erste** Person, die sich
über Google oder Microsoft anmeldet, wird Administrator. Jede weitere bekommt
die normale Nutzerrolle.

Dieses Zeitfenster steht jedem offen, der die Adresse kennt. Trag deshalb die
erlaubten Domains ein oder setze `GOOGLE_HOSTED_DOMAIN`, bevor die
Installation öffentlich erreichbar ist.

---

## Wenn es nicht funktioniert

**`redirect_uri_mismatch`**
Die häufigste Ursache. Die URI in Google muss zeichengenau mit der
übereinstimmen, die Pondshare aufruft. Prüfe `APP_URL` in der `.env` — läuft
die App hinter einem Reverse Proxy, meldet sie sonst `http://localhost`
statt der öffentlichen Adresse.

**`access_blocked` / „App ist nicht verifiziert"**
Der Zustimmungsbildschirm steht auf „Extern". Auf „Intern" umstellen; das
geht nur, wenn das Projekt unter eurer Organisation liegt.

**Anmeldung klappt, aber kein Konto entsteht**
Die Selbstregistrierung ist abgeschaltet oder die Domain steht nicht in den
erlaubten Domains. Beides unter *Einstellungen → Systemverwaltung*.

---

## Was ich davon brauche

Wenn du die drei Werte hast, sag Bescheid — dann baue ich den
Anmeldeweg fertig. Der Umbau im Code ist unabhängig davon schon möglich; die
Werte brauche ich erst zum Testen.
