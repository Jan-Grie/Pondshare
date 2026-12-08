<?php

namespace App\Services;

use App\Mail\LinkInvitation;
use App\Mail\LinkPassword;
use App\Models\Link;
use App\Models\LinkRecipient;
use Illuminate\Support\Facades\Mail;

/**
 * Creates and notifies the recipients of a link.
 *
 * On the timing of the mails: the link password is only stored as a hash.
 * It can therefore only be sent in the moment it is set — when the link is
 * created or changed. Afterwards nobody knows it any more, not even the
 * server.
 *
 * Consequence for the interface: there is no "send the password again",
 * only "set a new password and send again".
 */
class LinkRecipientService
{
    /**
     * Syncs the recipients of a link.
     *
     * Addresses that are added get created. Addresses that disappear are
     * revoked rather than deleted, so it stays visible who once had the
     * link and when they opened it.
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

            // Added back: lift the revocation, refresh the name.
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
     * Sends the invitations.
     *
     * Two separate messages per recipient when a password was set: one with
     * the link, one with the password. Both go through the queue — with ten
     * recipients nobody should wait for twenty SMTP connections.
     *
     * @param  LinkRecipient[]  $recipients
     * @param  string|null  $plainPassword  Only known while it is being set.
     */
    public function notify(
        array $recipients,
        ?string $plainPassword = null,
        ?string $senderName = null,
        ?string $note = null,
        ?string $locale = null,
    ): int {
        // The language of the recipient is unknown — they have no account.
        // The best available clue is the language of whoever shares. With
        // nothing given, the default of the installation applies.
        //
        // Without this line the mails would go out in the language of the
        // queue worker, which has nothing to do with anybody.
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
     * Personal address of a recipient.
     *
     * Follows the same rule as the link itself: whoever may download gets
     * the /shares path, upload-only links the /uploads path.
     */
    public function urlFor(LinkRecipient $recipient): string
    {
        return $recipient->link->allowsDownload()
            ? route('shares.show', ['token' => $recipient->token])
            : route('uploads.show', ['token' => $recipient->token]);
    }
}
