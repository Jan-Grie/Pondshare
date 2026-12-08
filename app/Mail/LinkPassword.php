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
 * The password, in a message of its own, without the link.
 *
 * Separate from the invitation so no single message grants access on its
 * own. The address of the link is therefore **not** in here, only the name
 * of the pond for context.
 *
 * A limitation worth knowing: both messages go to the same address. The
 * separation does not help against somebody controlling the mailbox, but
 * it does help against accidental forwarding and against one message being
 * read along the way.
 */
class LinkPassword extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly LinkRecipient $recipient,
        /**
         * In clear text — and only here.
         *
         * The database holds the hash alone. The password can therefore
         * only be sent in the moment it is set; afterwards nobody knows
         * it, not even the server.
         */
        public readonly string $password,
        public readonly ?string $senderName = null,
    ) {}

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
                'recipient' => $this->recipient,
                'pond' => $this->recipient->link->pond,
                'password' => $this->password,
                'senderName' => $this->senderName,
                'appName' => SystemSetting::appName(),
            ],
        );
    }
}
