<?php

namespace App\Http\Controllers;

use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Validation\Rule;

use App\Models\ActivityLog;
use App\Models\Pond;
use App\Models\SystemSetting;
use App\Models\User;
use App\Services\ActivityLogger;

class PondController extends Controller
{
    use AuthorizesRequests;

    /**
     * Shows a list of all ponds of the authenticated user.
     */
    public function index()
    {
        $user = Auth::user();

        // Eigene, Team- und geteilte Ponds in einer Abfrage. Der Scope kennt
        // dieselbe Regel wie PondPolicy; Dubletten entstehen dabei nicht.
        $ponds = Pond::accessibleBy($user)
            ->get()
            ->map(fn($pond) => [
                'id' => $pond->id,
                'name' => $pond->name,
                'created_at' => $pond->created_at,
                'files_count' => $pond->files()->count(),
                'size_bytes' => $pond->activeFilesSize(),
                'shared_links_count' => $pond->links()->count(),
                'is_owner' => $pond->user_id === $user->id,
                'visibility' => $pond->visibility,
            ])
            // Eigene Ponds zuerst, danach nach Alter — wie vor der
            // Zusammenlegung der drei Einzelabfragen.
            ->sortBy([
                fn($a, $b) => ($b['is_owner'] <=> $a['is_owner']),
                fn($a, $b) => ($b['created_at'] <=> $a['created_at']),
            ]);

        return Inertia::render('ponds/index', [
            'ponds' => $ponds->values(),
        ]);
    }


    public function show($id)
    {
        $pond = Pond::with([
            'files.user',
            'links.recipients',
            'collaborators.user',
            'user',
        ])->findOrFail($id);

        $this->authorize('view', $pond);

        // Eine Liste statt zweier. Was ein Link darf, steht in can_download
        // und can_upload — die Oberfläche zeigt das als Abzeichen an.
        $links = [
            'newLinkPlaceholder' => config('app.url') . '/shares',
            'items' => $pond->links->map(function ($link) {
                return [
                    'id' => $link->id,
                    'name' => $link->name,
                    'created_at' => $link->created_at,
                    'expires_at' => $link->expires_at ?: null,
                    'has_password' => $link->password_enabled,
                    'can_download' => $link->allowsDownload(),
                    'can_upload' => $link->allowsUpload(),
                    'recipients' => $link->recipients->map(fn($r) => [
                        'id'             => $r->id,
                        'email'          => $r->email,
                        'name'           => $r->name,
                        'sent_at'        => $r->sent_at,
                        'last_opened_at' => $r->last_opened_at,
                        'open_count'     => $r->open_count,
                        'revoked'        => $r->revoked_at !== null,
                    ])->values(),
                    'downloads' => $link->download_count ?? 0,
                    'uploads' => $link->upload_count ?? 0,
                    'full_url' => $link->allowsDownload()
                        ? route('shares.show', ['token' => $link->token])
                        : route('uploads.show', ['token' => $link->token]),
                ];
            })->toArray(),
        ];

        $collaborators = $pond->collaborators->map(fn ($c) => [
            'id' => $c->id,
            'user_id' => $c->user_id,
            'name' => $c->user?->name,
            'email' => $c->user?->email,
            'permission' => $c->permission,
        ])->toArray();

        $existingUserIds = array_merge(
            [$pond->user_id],
            array_column($collaborators, 'user_id')
        );

        $availableUsers = User::whereNotIn('id', $existingUserIds)
            ->where('active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'email'])
            ->map(fn($u) => ['id' => $u->id, 'name' => $u->name, 'email' => $u->email])
            ->toArray();

        $isOwner = $pond->user_id === Auth::id();

        // Effektives Recht: ein ausdrücklicher Collaborator-Eintrag sticht das
        // Team-Recht. Ohne Eintrag gilt auf Team-Ponds das Team-Recht, sonst
        // kein Zugriff. Die Oberfläche blendet Aktionen danach aus — sie muss
        // deshalb dasselbe Ergebnis sehen wie die Policy.
        $explicit = optional($pond->collaborators->firstWhere('user_id', Auth::id()))->permission;

        $myPermission = match (true) {
            $isOwner              => null,
            $explicit === 'write' => 'write',
            $pond->isTeamVisible() => $pond->teamPermission(),
            default               => $explicit,
        };

        return Inertia::render('ponds/pond-detailed', [
            'pond' => [
                'id' => $pond->id,
                'name' => $pond->name,
                'size_bytes' => $pond->activeFilesSize(),
                'created_at' => $pond->created_at,
                'is_owner' => $isOwner,
                'my_permission' => $myPermission,
                'owner_name' => $pond->user?->name,
                'visibility' => $pond->visibility,
                'team_permission' => $pond->team_permission,
            ],
            'files' => Inertia::defer(fn () =>
                $pond->files()
                    ->with('user')
                    ->get()
                    ->map(function ($file) {
                        $isPreviewable = $file->isPreviewable();

                        return [
                            'id' => $file->id,
                            'name' => $file->name . '.' . $file->extension,
                            'folder' => $file->folder(),
                            'human_size' => $file->human_size,
                            'uploaded_at' => $file->created_at,
                            'uploader' => $file->user_id
                                ? optional($file->user)->name
                                : $file->uploaded_by,
                            'extension' => $file->extension,
                            'scan_status' => $file->scan_status,
                            'mime_type' => $file->mime_type,
                            'size' => $file->size,
                            'path' => $file->path,
                            'previewable' => $isPreviewable,
                            'preview_url' => $isPreviewable
                                ? route('files.previewInfo', ['file' => $file->id])
                                : null,
                        ];
                })
            ),
            'links' => $links,
            // Was in diesem Pond passiert ist. Der Reiter "Aktivität" zeigt
            // es; die Einträge tragen die Pond-Kennung in ihren Metadaten.
            'activities' => Inertia::defer(fn () =>
                ActivityLog::where('metadata->pond_id', $pond->id)
                    ->with('user')
                    ->orderByDesc('created_at')
                    ->limit(50)
                    ->get()
                    ->map(fn ($a) => [
                        'id'          => $a->id,
                        'type'        => $a->type,
                        'description' => $a->description,
                        'actor'       => $a->user?->name,
                        'when'        => $a->created_at->toISOString(),
                    ])
            ),
            'collaborators' => $collaborators,
            'available_users' => $availableUsers,
            'force_password_for_links' => SystemSetting::forcePasswordForLinks(),
            'min_length_password' => SystemSetting::minLinkPasswordLength(),
            'max_link_duration' => SystemSetting::maxLinkExpirationDays(),
            'force_expiration_date' => SystemSetting::requireExpiryForLinks(),
        ]);
    }

    public function store(Request $request)
    {
        $this->authorize('create', Pond::class);

        //Validate the request
        $validated = $request->validate([
            "name" => "required|string|max:100",
            "visibility" => ['nullable', Rule::in(Pond::VISIBILITIES)],
            "team_permission" => ['nullable', Rule::in(Pond::PERMISSIONS)],
        ]);

        $user = Auth::user();

        //Create New Pond for the current user
        $pond = $user->ponds()->create([
            'name' => $validated['name'],
            'visibility' => $validated['visibility'] ?? Pond::VISIBILITY_PRIVATE,
            'team_permission' => $validated['team_permission'] ?? 'write',
        ]);

        ActivityLogger::log($user->id, 'pond_created', 'Created pond "' . $pond->name . '"', ['pond_id' => $pond->id]);

        return redirect()->route('ponds.index')->with('success', __('Pond created successfully.'));
    }

    public function destroy(Pond $pond)
    {
        $this->authorize("delete", $pond);

        $user = Auth::user();
        ActivityLogger::log($user->id, 'pond_deleted', 'Deleted pond "' . $pond->name . '"', ['pond_name' => $pond->name]);

        $pond->delete();

        return Redirect::route('ponds.index')->with('success', __('Pond deleted successfully.'));
    }

    public function update(Request $request, Pond $pond)
    {
        $this->authorize('update', $pond);

        $validated = $request->validate([
            "name" => ["required", "string", "min:1", "max:255"],
            "visibility" => ['nullable', Rule::in(Pond::VISIBILITIES)],
            "team_permission" => ['nullable', Rule::in(Pond::PERMISSIONS)],
        ]);

        // Sichtbarkeit darf nur der Eigentümer ändern — Umbenennen steht auch
        // Write-Collaborators offen, die Zugriffsregeln aber nicht.
        if (! Auth::user()->can('manageCollaborators', $pond)) {
            unset($validated['visibility'], $validated['team_permission']);
        }

        $pond->update(array_filter(
            $validated,
            fn($value) => $value !== null
        ));

        return Redirect::route("ponds.show", $pond->id)
            ->with('success', __('Pond updated.'));
    }

}
