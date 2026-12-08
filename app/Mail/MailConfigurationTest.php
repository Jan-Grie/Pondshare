<?php

namespace App\Mail;

use App\Models\SystemSetting;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/**
 * Test message for checking the mail settings.
 *
 * Deliberately **without** ShouldQueue: the administrator should see right
 * away whether sending works. Through the queue only "queued" would come
 * back and an SMTP error would land quietly in the log — exactly what this
 * function is meant to prevent.
 */
class MailConfigurationTest extends Mailable
{
    public function __construct(public readonly string $triggeredBy) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: __('Test email from :app', ['app' => SystemSetting::appName()]),
        );
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'emails.configuration-test',
            with: [
                'appName' => SystemSetting::appName(),
                'triggeredBy' => $this->triggeredBy,
                'mailer' => config('mail.default'),
                'host' => config('mail.mailers.smtp.host'),
                'from' => config('mail.from.address'),
                'appUrl' => config('app.url'),
            ],
        );
    }
}
