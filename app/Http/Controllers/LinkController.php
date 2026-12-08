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
 * Managing links, for signed-in users.
 *
 * A link can allow downloading, uploading or both; the capabilities can be
 * changed afterwards.
 */
class LinkController extends Controller
{
    public function __construct(private readonly LinkRecipientService $recipients) {}

    /**
     * Rules for creating and editing.
     *
     * The system settings (required password, minimum length, maximum
     * lifetime, required expiry) apply to every kind of link.
     */
    private function rules(Pond $pond, ?Link $existing = null): array
    {
        $forcePassword = SystemSetting::forcePasswordForLinks();
        $minPasswordLength = SystemSetting::minLinkPasswordLength();
        $maxExpirationDays = SystemSetting::maxLinkExpirationDays();
        $requireExpiry = SystemSetting::requireExpiryForLinks();

        $nameUnique = Rule::unique('links')->where(fn ($q) => $q->where('pond_id', $pond->id));
        if ($existing) {
            $nameUnique = $nameUnique->ignore($existing->id);
        }

        return [
            'name' => ['required', 'string', 'max:255', $nameUnique],

            // At least one capability has to be set.
            'can_download' => ['required_without:can_upload', 'boolean'],
            'can_upload' => ['required_without:can_download', 'boolean'],

            // A required password applies when creating, and when editing
            // only if none is set yet — the stored hash cannot be read back
            // for a simple name change.
            'password' => ($forcePassword && ! ($existing?->isPasswordProtected() ?? false))
                ? ['required', 'string', 'min:'.$minPasswordLength, 'max:255']
                : ['nullable', 'string', 'min:'.$minPasswordLength, 'max:255'],

            // Recipients: each one gets a personal address, while the
            // general link stays valid alongside them.
            'recipients' => ['sometimes', 'array', 'max:200'],
            'recipients.*.email' => ['required', 'email', 'max:255'],
            'recipients.*.name' => ['nullable', 'string', 'max:255'],
            'send_mails' => ['sometimes', 'boolean'],
            'note' => ['nullable', 'string', 'max:2000'],

            'expires_at' => $requireExpiry
                ? ['required', 'date', 'after:now', 'before_or_equal:'.Carbon::now()->addDays($maxExpirationDays)->toDateString()]
                : ['nullable', 'date', 'after:now', 'before_or_equal:'.Carbon::now()->addDays($maxExpirationDays)->toDateString()],
        ];
    }

    /**
     * At least one capability, checked separately so the error message
     * ends up on the right field.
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
            'id' => $link->id,
            'name' => $link->name,
            'token' => $link->token,
            'full_url' => $link->allowsDownload()
                ? url('/shares/'.$link->token)
                : url('/uploads/'.$link->token),
            'created_at' => $link->created_at,
            'expires_at' => $link->expires_at,
            'has_password' => $link->password_enabled,
            'can_download' => $link->allowsDownload(),
            'can_upload' => $link->allowsUpload(),
            'downloads' => $link->download_count,
            'uploads' => $link->upload_count,
            'recipients' => $link->recipients->map(fn ($r) => [
                'id' => $r->id,
                'email' => $r->email,
                'name' => $r->name,
                'url' => $this->recipients->urlFor($r),
                'sent_at' => $r->sent_at,
                'last_opened_at' => $r->last_opened_at,
                'open_count' => $r->open_count,
                'revoked' => $r->isRevoked(),
            ])->values(),
        ];
    }

    public function store(Request $request, Pond $pond)
    {
        $this->authorize('manageLinks', $pond);
        $this->assertHasCapability($request);

        $data = $request->validate($this->rules($pond));

        $link = Link::create([
            'pond_id' => $pond->id,
            'name' => $data['name'],
            'token' => Link::generateToken(),
            'can_download' => $request->boolean('can_download'),
            'can_upload' => $request->boolean('can_upload'),
            'password_enabled' => ! empty($data['password']),
            'password_hash' => ! empty($data['password']) ? Hash::make($data['password']) : null,
            'expires_at' => $data['expires_at'] ?? null,
        ]);

        $this->handleRecipients($request, $link, $data['password'] ?? null);

        return response()->json([
            'success' => true,
            'link' => $this->present($link->fresh('recipients')),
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

        $link->name = $data['name'];
        $link->can_download = $request->boolean('can_download');
        $link->can_upload = $request->boolean('can_upload');
        $link->expires_at = $data['expires_at'] ?? null;

        // An empty password field means "leave unchanged"; removing goes
        // through the separate remove_password flag.
        if (! empty($data['password'])) {
            $link->password_enabled = true;
            $link->password_hash = Hash::make($data['password']);
        } elseif ($request->boolean('remove_password')) {
            // With passwords required, removing one would bypass the
            // setting through the edit dialog.
            if (SystemSetting::forcePasswordForLinks()) {
                abort(422, __('Passwords are required for all links and cannot be removed.'));
            }

            $link->password_enabled = false;
            $link->password_hash = null;
        }

        $link->save();

        $this->handleRecipients($request, $link, $data['password'] ?? null);

        return response()->json([
            'success' => true,
            'link' => $this->present($link->fresh('recipients')),
        ]);
    }

    /**
     * Syncs recipients and notifies them if asked to.
     *
     * Mails are only sent here because this is the only place where the
     * password exists in clear text; the database holds the hash alone.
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

        // Only new recipients get mail; everybody else already has the
        // link and should not receive it again on every edit.
        $this->recipients->notify(
            recipients: $result['created'],
            plainPassword: $plainPassword,
            senderName: $request->user()?->name,
            note: $request->input('note'),
            locale: $request->user()?->locale,
        );
    }

    /**
     * Sends the invitation to existing recipients again.
     *
     * Without the password — it is no longer known after creation. To
     * deliver one again, set a new one.
     */
    public function resend(Request $request, Pond $pond, Link $link)
    {
        $this->authorize('manageLinks', $pond);

        abort_if($link->pond_id !== $pond->id, 403);

        $data = $request->validate([
            'recipient_ids' => ['required', 'array'],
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
            'sent' => $count,
            'note' => $link->isPasswordProtected()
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
