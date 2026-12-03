<?php

namespace App\Http\Controllers;

use App\Models\Link;
use App\Models\Pond;
use App\Models\SystemSetting;
use App\Services\LinkRecipientService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

/**
 * Verwaltung von Links — angemeldeter Bereich.
 *
 * Ersetzt die Verwaltungsteile von ShareLinkController und
 * ExternalUploadLinkController. Ein Link kann herunterladen, hochladen oder
 * beides; die Fähigkeiten sind nachträglich änderbar.
 */
class LinkController extends Controller
{
    public function __construct(private readonly LinkRecipientService $recipients)
    {
    }

    /**
     * Regeln für Anlegen und Bearbeiten.
     *
     * Die Systemeinstellungen (Passwortpflicht, Mindestlänge, maximale
     * Laufzeit, Ablaufpflicht) gelten unverändert für beide Linkarten.
     */
    private function rules(Pond $pond, ?Link $existing = null): array
    {
        $forcePassword     = SystemSetting::forcePasswordForLinks();
        $minPasswordLength = SystemSetting::minLinkPasswordLength();
        $maxExpirationDays = SystemSetting::maxLinkExpirationDays();
        $requireExpiry     = SystemSetting::requireExpiryForLinks();

        $nameUnique = Rule::unique('links')->where(fn($q) => $q->where('pond_id', $pond->id));
        if ($existing) {
            $nameUnique = $nameUnique->ignore($existing->id);
        }

        return [
            'name' => ['required', 'string', 'max:255', $nameUnique],

            // Mindestens eine Fähigkeit muss gesetzt sein — ein Link, der
            // weder herunterladen noch hochladen darf, wäre sinnlos.
            'can_download' => ['required_without:can_upload', 'boolean'],
            'can_upload'   => ['required_without:can_download', 'boolean'],

            // Passwortpflicht gilt beim Anlegen — und beim Bearbeiten nur
            // dann, wenn noch keines gesetzt ist. Sonst müsste man bei jeder
            // Namenskorrektur das Passwort neu eintippen, und da es nur als
            // Hash vorliegt, könnte man es nicht einmal nachschlagen.
            'password' => ($forcePassword && ! ($existing?->isPasswordProtected() ?? false))
                ? ['required', 'string', 'min:' . $minPasswordLength, 'max:255']
                : ['nullable', 'string', 'min:' . $minPasswordLength, 'max:255'],

            // Empfänger. Trägt man welche ein, bekommt jeder eine eigene
            // Adresse — der allgemeine Link bleibt daneben gültig.
            'recipients'         => ['sometimes', 'array', 'max:200'],
            'recipients.*.email' => ['required', 'email', 'max:255'],
            'recipients.*.name'  => ['nullable', 'string', 'max:255'],
            'send_mails'         => ['sometimes', 'boolean'],
            'note'               => ['nullable', 'string', 'max:2000'],

            'expires_at' => $requireExpiry
                ? ['required', 'date', 'after:now', 'before_or_equal:' . Carbon::now()->addDays($maxExpirationDays)->toDateString()]
                : ['nullable', 'date', 'after:now', 'before_or_equal:' . Carbon::now()->addDays($maxExpirationDays)->toDateString()],
        ];
    }

    /**
     * Mindestens eine Fähigkeit — als eigene Prüfung, damit die Fehlermeldung
     * am richtigen Feld hängt.
     */
    private function assertHasCapability(Request $request): void
    {
        if (! $request->boolean('can_download') && ! $request->boolean('can_upload')) {
            abort(422, __('A link must allow at least downloading or uploading.'));
        }
    }

    private function present(Link $link): array
    {
        return [
            'id'           => $link->id,
            'name'         => $link->name,
            'token'        => $link->token,
            'full_url'     => $link->allowsDownload()
                ? url('/shares/' . $link->token)
                : url('/uploads/' . $link->token),
            'created_at'   => $link->created_at,
            'expires_at'   => $link->expires_at,
            'has_password' => $link->password_enabled,
            'can_download' => $link->allowsDownload(),
            'can_upload'   => $link->allowsUpload(),
            'downloads'    => $link->download_count,
            'uploads'      => $link->upload_count,
            'recipients'   => $link->recipients->map(fn($r) => [
                'id'             => $r->id,
                'email'          => $r->email,
                'name'           => $r->name,
                'url'            => $this->recipients->urlFor($r),
                'sent_at'        => $r->sent_at,
                'last_opened_at' => $r->last_opened_at,
                'open_count'     => $r->open_count,
                'revoked'        => $r->isRevoked(),
            ])->values(),
        ];
    }

    public function store(Request $request, Pond $pond)
    {
        $this->authorize('manageLinks', $pond);
        $this->assertHasCapability($request);

        $data = $request->validate($this->rules($pond));

        $link = Link::create([
            'pond_id'          => $pond->id,
            'name'             => $data['name'],
            'token'            => Link::generateToken(),
            'can_download'     => $request->boolean('can_download'),
            'can_upload'       => $request->boolean('can_upload'),
            'password_enabled' => ! empty($data['password']),
            'password_hash'    => ! empty($data['password']) ? Hash::make($data['password']) : null,
            'expires_at'       => $data['expires_at'] ?? null,
        ]);

        $this->handleRecipients($request, $link, $data['password'] ?? null);

        return response()->json([
            'success' => true,
            'link'    => $this->present($link->fresh('recipients')),
        ], 201);
    }

    public function update(Request $request, Pond $pond, Link $link)
    {
        $this->authorize('manageLinks', $pond);

        if ($link->pond_id !== $pond->id) {
            abort(403, 'Unauthorized');
        }

        $this->assertHasCapability($request);

        $data = $request->validate($this->rules($pond, $link));

        $link->name         = $data['name'];
        $link->can_download = $request->boolean('can_download');
        $link->can_upload   = $request->boolean('can_upload');
        $link->expires_at   = $data['expires_at'] ?? null;

        // Leeres Passwortfeld heißt "unverändert lassen". Entfernen geschieht
        // über das eigene Flag remove_password.
        if (! empty($data['password'])) {
            $link->password_enabled = true;
            $link->password_hash    = Hash::make($data['password']);
        } elseif ($request->boolean('remove_password')) {
            // Bei aktiver Passwortpflicht darf es nicht entfernt werden —
            // sonst liesse sich die Einstellung über den Bearbeiten-Dialog
            // aushebeln.
            if (SystemSetting::forcePasswordForLinks()) {
                abort(422, __('Passwords are required for all links and cannot be removed.'));
            }

            $link->password_enabled = false;
            $link->password_hash    = null;
        }

        $link->save();

        $this->handleRecipients($request, $link, $data['password'] ?? null);

        return response()->json([
            'success' => true,
            'link'    => $this->present($link->fresh('recipients')),
        ]);
    }

    /**
     * Empfänger abgleichen und bei Bedarf benachrichtigen.
     *
     * Der Versand passiert nur hier, weil nur hier das Passwort im Klartext
     * vorliegt — in der Datenbank steht ausschliesslich der Hash.
     * Nachträglich liesse es sich nicht mehr verschicken.
     */
    private function handleRecipients(Request $request, Link $link, ?string $plainPassword): void
    {
        if (! $request->has('recipients')) {
            return;
        }

        $result = $this->recipients->sync($link, $request->input('recipients', []));

        if (! $request->boolean('send_mails', true)) {
            return;
        }

        // Nur Neue bekommen Post. Wer den Link schon hat, soll ihn nicht bei
        // jeder Namenskorrektur erneut geschickt bekommen.
        $this->recipients->notify(
            recipients: $result['created'],
            plainPassword: $plainPassword,
            senderName: $request->user()?->name,
            note: $request->input('note'),
            locale: $request->user()?->locale,
        );
    }

    /**
     * Einladung an bestehende Empfänger erneut verschicken.
     *
     * Ohne Passwort — das ist nach dem Anlegen nicht mehr bekannt. Wer das
     * Passwort erneut zustellen will, muss ein neues setzen.
     */
    public function resend(Request $request, Pond $pond, Link $link)
    {
        $this->authorize('manageLinks', $pond);

        abort_if($link->pond_id !== $pond->id, 403);

        $data = $request->validate([
            'recipient_ids'   => ['required', 'array'],
            'recipient_ids.*' => ['integer'],
        ]);

        $recipients = $link->activeRecipients()
            ->whereIn('id', $data['recipient_ids'])
            ->get()
            ->all();

        $count = $this->recipients->notify(
            recipients: $recipients,
            plainPassword: null,
            senderName: $request->user()?->name,
            locale: $request->user()?->locale,
        );

        return response()->json([
            'success' => true,
            'sent'    => $count,
            'note'    => $link->isPasswordProtected()
                ? __('The password was not resent — it is only stored as a hash. Set a new password to send it again.')
                : null,
        ]);
    }

    public function destroy(Pond $pond, Link $link)
    {
        $this->authorize('manageLinks', $pond);

        if ($link->pond_id !== $pond->id) {
            abort(403);
        }

        $link->delete();

        return back()->with('success', __('Link deleted successfully.'));
    }

    public function extend(Request $request, Link $link)
    {
        $this->authorize('manageLinks', $link->pond);

        $data = $request->validate([
            'days' => ['required', 'integer', 'min:1', 'max:365'],
        ]);

        $link->extendExpiration($data['days']);

        return back()->with('success', __('Link extended.'));
    }
}
