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
 * Die Einladung — enthält den persönlichen Link, aber **nie** das Passwort.
 *
 * Das Passwort geht in einer zweiten, eigenen Nachricht raus
 * (siehe LinkPassword). Grund: Eine weitergeleitete oder in einem Archiv
 * liegende Einladung soll für sich genommen keinen Zugriff gewähren.
 */
class LinkInvitation extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly LinkRecipient $recipient,
        public readonly string $url,
        /** Hinweis an den Empfänger, dass eine zweite Mail folgt. */
        public readonly bool $passwordFollows = false,
        public readonly ?string $senderName = null,
        public readonly ?string $note = null,
    ) {
    }

    public function envelope(): Envelope
    {
        $pond = $this->recipient->link->pond->name;

        return new Envelope(
            subject: $this->senderName
                ? __(':sender has shared files with you: :pond', [
                    'sender' => $this->senderName,
                    'pond'   => $pond,
                ])
                : __('Files have been shared with you: :pond', ['pond' => $pond]),
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.link-invitation',
            with: [
                'recipient'       => $this->recipient,
                'link'            => $this->recipient->link,
                'pond'            => $this->recipient->link->pond,
                'url'             => $this->url,
                'passwordFollows' => $this->passwordFollows,
                'senderName'      => $this->senderName,
                'note'            => $this->note,
                'appName'         => SystemSetting::appName(),
            ],
        );
    }
}
