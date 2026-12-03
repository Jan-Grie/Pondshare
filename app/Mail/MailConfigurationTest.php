<?php

namespace App\Mail;

use App\Models\SystemSetting;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/**
 * Testnachricht zur Prüfung der Mail-Einstellungen.
 *
 * Bewusst **ohne** ShouldQueue: Der Administrator soll sofort sehen, ob der
 * Versand klappt. Über die Queue käme nur „in Warteschlange gestellt"
 * zurück, und ein SMTP-Fehler landete still im Log — genau das, was diese
 * Funktion verhindern soll.
 */
class MailConfigurationTest extends Mailable
{
    public function __construct(public readonly string $triggeredBy)
    {
    }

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
                'appName'     => SystemSetting::appName(),
                'triggeredBy' => $this->triggeredBy,
                'mailer'      => config('mail.default'),
                'host'        => config('mail.mailers.smtp.host'),
                'from'        => config('mail.from.address'),
                'appUrl'      => config('app.url'),
            ],
        );
    }
}
