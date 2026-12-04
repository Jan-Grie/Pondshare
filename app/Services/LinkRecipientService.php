<?php

namespace App\Services;

use App\Mail\LinkInvitation;
use App\Mail\LinkPassword;
use App\Models\Link;
use App\Models\LinkRecipient;
use Illuminate\Support\Facades\Mail;

/**
 * Empfänger eines Links anlegen und benachrichtigen.
 *
 * **Zum Zeitpunkt des Versands:** Das Link-Passwort liegt in der Datenbank
 * ausschliesslich als Hash. Versenden lässt es sich deshalb nur in dem
 * Moment, in dem es gesetzt wird — also beim Anlegen oder Ändern des Links.
 * Danach kennt es niemand mehr, auch der Server nicht.
 *
 * Folge für die Oberfläche: „Passwort nochmal schicken" gibt es nicht, nur
 * „neues Passwort setzen und erneut versenden".
 */
class LinkRecipientService
{
    /**
     * Empfänger an einem Link abgleichen.
     *
     * Adressen, die neu dazukommen, werden angelegt. Adressen, die
     * verschwinden, werden gesperrt statt gelöscht — so bleibt
     * nachvollziehbar, wer den Link einmal hatte und wann er ihn geöffnet
     * hat.
     *
     * @param  array<int, array{email:string, name?:string|null}>  $recipients
     * @return array{created: LinkRecipient[], revoked: int}
     */
    public function sync(Link $link, array $recipients): array
    {
        $wanted = [];

        foreach ($recipients as $entry) {
            $email = strtolower(trim($entry['email'] ?? ''));
            if ($email === '') {
                continue;
            }
            $wanted[$email] = $entry['name'] ?? null;
        }

        $existing = $link->recipients()->get()->keyBy(fn ($r) => strtolower($r->email));
        $created = [];

        foreach ($wanted as $email => $name) {
            $current = $existing->get($email);

            if ($current === null) {
                $created[] = $link->recipients()->create([
                    'email' => $email,
                    'name' => $name,
                    'token' => LinkRecipient::generateToken(),
                ]);

                continue;
            }

            // Wieder aufgenommen: Sperre aufheben, Name auffrischen.
            $current->fill(['name' => $name, 'revoked_at' => null])->save();
        }

        $revoked = 0;

        foreach ($existing as $email => $recipient) {
            if (! array_key_exists($email, $wanted) && ! $recipient->isRevoked()) {
                $recipient->fill(['revoked_at' => now()])->save();
                $revoked++;
            }
        }

        return ['created' => $created, 'revoked' => $revoked];
    }

    /**
     * Einladungen verschicken.
     *
     * Zwei getrennte Nachrichten je Empfänger, wenn ein Passwort gesetzt
     * wurde: eine mit dem Link, eine mit dem Passwort. Beide laufen über die
     * Queue — bei zehn Empfängern soll niemand auf zwanzig SMTP-Verbindungen
     * warten.
     *
     * @param  LinkRecipient[]  $recipients
     * @param  string|null  $plainPassword  Nur beim Setzen bekannt.
     */
    public function notify(
        array $recipients,
        ?string $plainPassword = null,
        ?string $senderName = null,
        ?string $note = null,
        ?string $locale = null,
    ): int {
        // Die Sprache des Empfängers kennen wir nicht — er hat kein Konto.
        // Als bester verfügbarer Anhaltspunkt dient die Sprache dessen, der
        // teilt: Eine deutsche Agentur schreibt in aller Regel an deutsche
        // Kunden. Ohne Angabe gilt die Voreinstellung der Installation.
        //
        // Ohne diese Zeile liefe der Versand in der Sprache des
        // Queue-Workers, die mit niemandem etwas zu tun hat.
        $locale ??= config('app.locale');

        $sent = 0;

        foreach ($recipients as $recipient) {
            $url = $this->urlFor($recipient);

            Mail::to($recipient->email)->locale($locale)->queue(new LinkInvitation(
                recipient: $recipient,
                url: $url,
                passwordFollows: $plainPassword !== null,
                senderName: $senderName,
                note: $note,
            ));

            if ($plainPassword !== null) {
                Mail::to($recipient->email)->locale($locale)->queue(new LinkPassword(
                    recipient: $recipient,
                    password: $plainPassword,
                    senderName: $senderName,
                ));
            }

            $recipient->fill(['sent_at' => now()])->save();
            $sent++;
        }

        return $sent;
    }

    /**
     * Persönliche Adresse eines Empfängers.
     *
     * Folgt derselben Regel wie beim Link selbst: Wer herunterladen darf,
     * bekommt den /shares-Pfad, reine Upload-Links den /uploads-Pfad.
     */
    public function urlFor(LinkRecipient $recipient): string
    {
        return $recipient->link->allowsDownload()
            ? route('shares.show', ['token' => $recipient->token])
            : route('uploads.show', ['token' => $recipient->token]);
    }
}
