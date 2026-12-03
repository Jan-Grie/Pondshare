<?php

namespace App\Mail;

use App\Models\LinkRecipient;
use App\Models\SystemSetting;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Das Passwort — in einer eigenen Nachricht, ohne den Link.
 *
 * Bewusst getrennt von der Einladung, damit keine einzelne Nachricht für
 * sich genommen Zugriff gewährt. Deshalb steht hier auch die Adresse des
 * Links **nicht** drin, nur der Name des Ponds zur Zuordnung.
 *
 * Einschränkung, die man kennen sollte: Beide Nachrichten gehen an dieselbe
 * Adresse. Gegen jemanden, der das Postfach kontrolliert, hilft die Trennung
 * nicht — wohl aber gegen versehentliches Weiterleiten und gegen Mitlesen
 * einer einzelnen Nachricht. Ein wirklich getrennter Kanal wäre SMS.
 */
class LinkPassword extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly LinkRecipient $recipient,
        /**
         * Im Klartext — und nur hier.
         *
         * In der Datenbank liegt ausschliesslich der Hash. Versenden lässt
         * sich das Passwort deshalb nur in dem Moment, in dem es gesetzt
         * wird; später kennt es niemand mehr, auch der Server nicht.
         */
        public readonly string $password,
        public readonly ?string $senderName = null,
    ) {
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: __('Your password for :pond', [
                'pond' => $this->recipient->link->pond->name,
            ]),
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.link-password',
            with: [
                'recipient'  => $this->recipient,
                'pond'       => $this->recipient->link->pond,
                'password'   => $this->password,
                'senderName' => $this->senderName,
                'appName'    => SystemSetting::appName(),
            ],
        );
    }
}
