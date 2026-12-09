# Pondshare

Self-hosted file sharing for agencies and teams. Put files in a pond, hand
out a link, get files back — the recipient never needs an account.

Pondshare is a Laravel 12 and React 19 application that ships as a single
Docker image. It runs on your own server, stores files on your own disk, and
scans every upload for viruses if you want it to.

**Manual: [docs.pondshare.com](https://docs.pondshare.com)** — setting it up
with Portainer, the reverse proxy, backups, troubleshooting and day-to-day
use. Written in German; this file covers the same ground in English, shorter.

![The Pondshare dashboard](docs/screenshots/dashboard.png)

---

## What it does

**Ponds.** A pond is a space for one project's files, shared with exactly the
people who belong to it. Private by default, or open to everyone on the
installation.

**Links instead of accounts.** One link type covers both directions: it can
allow downloads, uploads, or both. Protect it with a password, give it an
expiry date, or address it to named recipients — each of whom gets their own
link, so you can see who opened it and revoke access individually.

**Virus scanning.** Every upload is checked by ClamAV in the background.
Infected files are blocked from download and listed for an administrator.
Optional — Pondshare runs fine without it.

**Large files.** Uploads are split into chunks, so a 5 GB video survives a
flaky connection. Progress, speed and remaining time are shown live over a
WebSocket.

**Recovery.** Deleted ponds and files go to a bin and stay restorable for
30 days.

**Single sign-on.** Microsoft Entra and Google Workspace, alongside ordinary
password login. The first person to sign in can become the administrator, so
an SSO-only installation never needs a password account at all.

**Your branding.** Name, logo, background image and primary colour are set in
the interface. Pondshare derives the rest of the palette and warns you when a
colour does not carry readable text.

Interface and emails are available in German, English and Dutch, following
each user's own language setting.

---

## A look inside

A pond holds the files, the links that lead to them, and the people who may
see them.

![A pond with its files](docs/screenshots/pond.png)

One dialog covers every kind of link. Tick what it allows, set a password and
an expiry date, and add recipients if you want to know who opened it.

![Creating a link](docs/screenshots/create-link.png)

This is what the other side sees. No account, no sign-up, no app — a page
with the files on it.

![The page a recipient sees](docs/screenshots/share.png)

Every page comes in light and dark, following the system setting.

![Storage and downloads, in dark mode](docs/screenshots/usage-dark.png)

---

## Requirements

- Docker Engine 24 or newer
- 2 GB RAM, plus about 1 GB more if you enable ClamAV
- A reverse proxy terminating TLS (Pondshare serves plain HTTP on its port)

---

## Getting started

```sh
curl -O https://raw.githubusercontent.com/Jan-Grie/Pondshare/main/docker-compose.yml
```

Set at least `APP_URL`, then:

```sh
APP_URL=https://pondshare.example.com docker compose up -d
```

The first start creates the application key, runs the migrations and seeds an
administrator. **The password is printed once** — read it from the log:

```sh
docker compose logs app
```

Then open `APP_URL` and change it.

To enable virus scanning, start the stack with the `clamav` profile:

```sh
COMPOSE_PROFILES=clamav docker compose up -d
```

Running it through Portainer instead, or putting a reverse proxy in front of
it, is walked through step by step in the manual:
[Einrichten](https://docs.pondshare.com/installation/portainer) and
[Reverse Proxy](https://docs.pondshare.com/installation/reverse-proxy).

---

## Configuration

Everything is set through environment variables. `.env.example` documents all
of them, the manual explains them one by one under
[Konfigurationsvariablen](https://docs.pondshare.com/installation/variablen);
these are the ones that matter most.

| Variable | Meaning |
| --- | --- |
| `APP_URL` | Required. The address the application is reached at. |
| `HTTP_PORT` | Host port for the web server. Default `8080`. |
| `POSTGRES_PASSWORD` | Set it before the first start — Postgres will not change it later. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First account. Leave the password empty and one is generated. |
| `DEFAULT_USER_QUOTA_GB` | Storage per user. `0` means unlimited. |
| `MAIL_*` | Needed for recipient invitations. Without it, invitations only reach the log. |
| `CLAMAV_ENABLED` | Turn virus scanning on. Needs the `clamav` profile. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Sign-in with Google. The button appears once all three are set. |
| `AZURE_*` | Sign-in with Microsoft Entra. |
| `SSO_BOOTSTRAP_ADMIN` | Skip the password administrator; the first SSO sign-in becomes one instead. |
| `ALLOW_ACCOUNT_DELETION` | Whether users may delete their own account. |

`APP_KEY` is generated on first start and kept in the storage volume. Set it
yourself only if you are restoring an existing installation — a different key
makes stored secrets unreadable.

Whether single sign-on may create accounts is a setting, not a variable:
*Settings → System management → Registration*. Open registration and
sign-in through an identity provider are separate switches, because a
tenant is not the open internet. The allowed-domain list applies to both.

### Settings or variables

Outgoing mail, single sign-on, virus scanning and the default language can
be edited in *Settings → System management*; the variables above are then
only the initial values. A stored setting wins over the environment.

If you would rather keep some of that out of an administrator's hands, pull
it back with a comma-separated list:

```
SETTINGS_LOCKED=mail,sso
```

A locked area is shown read-only, naming the variable behind each field.
The lock lives in the environment on purpose — in the interface, any
administrator could simply undo it.

Adding another setting to that list is a single entry in
`config/managed.php`: the key, where it lands in the configuration, the
variable it falls back to, and its type. Secrets are encrypted at rest and
never sent to the browser.

---

## How it is put together

One image, several roles. The command decides which one a container takes:

| Role | Does |
| --- | --- |
| `web` (default) | nginx and PHP-FPM under supervisord |
| `queue` | Virus scans, ZIP archives, mail |
| `reverb` | WebSockets for upload progress and notifications |
| `scheduler` | Bin cleanup, signature refresh, abandoned uploads |

Alongside them run `postgres:17-alpine` and, optionally,
`clamav/clamav:stable`.

Keeping the code inside the image rather than in a shared volume means an
update replaces it wholesale. Only `storage` is a volume, so deleted files
actually disappear instead of lingering from the previous version.

The scheduler is easy to forget and silent when missing. *Settings → System
management → Installation* shows whether it is running.

---

## Development

```sh
composer install
npm install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed
composer run dev
```

`composer run dev` starts the server, the queue worker and Vite together.
Add `composer run dev:ssr` if you need Reverb as well.

```sh
npm run types        # TypeScript
npm run lint         # ESLint
npm run format       # Prettier
vendor/bin/pint      # PHP
```

Frontend and backend are joined by Inertia — there is no separate API.
Controllers return Inertia responses that render React pages. The design
follows the Pondshare style guide; the tokens live in
`resources/css/app.css`.

---

## Docker images

Published to `ghcr.io/jan-grie/pondshare` for `linux/amd64` and
`linux/arm64`. `latest` follows the default branch; releases are tagged by
version. Pin a version in production and update deliberately.

How to update an installation, what it does to the volumes, and how to get
back out again if a migration fails:
[Aktualisieren](https://docs.pondshare.com/betrieb/aktualisieren). Backing up
and restoring: [Sichern und Zurückspielen](https://docs.pondshare.com/betrieb/sicherung).

---

## Licence

MIT — see [LICENSE](LICENSE).
