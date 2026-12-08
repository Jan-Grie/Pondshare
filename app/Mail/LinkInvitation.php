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
 * The invitation — carries the personal link, but **never** the password.
 *
 * The password goes out in a second message of its own (see
 * LinkPassword), so a forwarded or archived invitation grants no access on
 * its own.
 */
class LinkInvitation extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly LinkRecipient $recipient,
        public readonly string $url,
        /** Tells the recipient that a second mail follows. */
        public readonly bool $passwordFollows = false,
        public readonly ?string $senderName = null,
        public readonly ?string $note = null,
    ) {}

    public function envelope(): Envelope
    {
        $pond = $this->recipient->link->pond->name;

        return new Envelope(
            subject: $this->senderName
                ? __(':sender has shared files with you: :pond', [
                    'sender' => $this->senderName,
                    'pond' => $pond,
                ])
                : __('Files have been shared with you: :pond', ['pond' => $pond]),
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.link-invitation',
            with: [
                'recipient' => $this->recipient,
                'link' => $this->recipient->link,
                'pond' => $this->recipient->link->pond,
                'url' => $this->url,
                'passwordFollows' => $this->passwordFollows,
                'senderName' => $this->senderName,
                'note' => $this->note,
                'appName' => SystemSetting::appName(),
            ],
        );
    }
}
