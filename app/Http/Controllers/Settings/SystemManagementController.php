<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Mail\MailConfigurationTest;
use App\Models\AllowedEmailDomain;
use App\Models\File;
use App\Models\Pond;
use App\Models\SystemSetting;
use App\Models\User;
use App\Services\ManagedSettings;
use App\Services\UpdateCheck;
use App\Support\BrandPalette;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class SystemManagementController extends Controller
{
    /** The style guide colour used when none is configured. */
    private const STANDARD_PRIMAER = '#2f4a3a';

    private function requireAdmin(): void
    {
        abort_unless(Auth::user()->isAdmin(), 403);
    }

    public function index(): Response
    {
        $this->requireAdmin();

        $settings = [
            'registration_enabled' => (bool) DB::table('settings')->where('key', 'registration_enabled')->value('value'),
            'restrict_registration_to_domains' => (bool) DB::table('settings')->where('key', 'restrict_registration_to_domains')->value('value'),
            'sso_auto_provision' => (bool) DB::table('settings')->where('key', 'sso_auto_provision')->value('value'),
        ];

        $linkSettings = [
            'force_password_for_all_links' => (bool) DB::table('settings')->where('key', 'force_password_for_all_links')->value('value'),
            'link_password_min_length' => (int) (DB::table('settings')->where('key', 'link_password_min_length')->value('value') ?? 8),
            'require_expiry_for_links' => (bool) DB::table('settings')->where('key', 'require_expiry_for_links')->value('value'),
            'default_link_expiration_days' => (int) (DB::table('settings')->where('key', 'default_link_expiration_days')->value('value') ?? 30),
            'max_links_expiration_days' => (int) (DB::table('settings')->where('key', 'max_links_expiration_days')->value('value') ?? 365),
            'default_quota_gb' => round((int) (DB::table('settings')->where('key', 'default_quota_bytes')->value('value') ?? 5368709120) / (1024 * 1024 * 1024), 2),
            'quota_email_warning_threshold' => (int) (DB::table('settings')->where('key', 'quota_email_warning_threshold')->value('value') ?? 80),
        ];

        $domains = AllowedEmailDomain::orderBy('domain')->get(['id', 'domain']);

        $pendingCount = DB::table('jobs')->count();

        try {
            $failedCount = DB::table('failed_jobs')->count();
            $recentFailed = DB::table('failed_jobs')
                ->orderByDesc('failed_at')
                ->limit(10)
                ->get(['id', 'queue', 'payload', 'failed_at'])
                ->map(function ($job) {
                    $payload = json_decode($job->payload, true);

                    return [
                        'id' => $job->id,
                        'queue' => $job->queue,
                        'job' => $payload['displayName'] ?? class_basename($payload['job'] ?? ''),
                        'failed_at' => $job->failed_at,
                    ];
                });
        } catch (\Exception $e) {
            $failedCount = 0;
            $recentFailed = collect();
        }

        $diskPath = storage_path();
        $diskTotal = @disk_total_space($diskPath) ?: null;
        $diskFree = @disk_free_space($diskPath) ?: null;
        $usedByApp = File::sum('size');

        // The scheduler leaves a trace every minute (see
        // routes/console.php). If it is missing or old, `schedule:work` is
        // not running, and neither is anything that depends on it.
        $heartbeat = Cache::get('system.scheduler_heartbeat');
        $heartbeatAge = $heartbeat
            ? Carbon::parse($heartbeat)->diffInSeconds(now())
            : null;

        return Inertia::render('settings/system-management', [
            'installation' => [
                // Put into the image when it is published; empty locally.
                // Read through config(), not env(): the entrypoint runs
                // `config:cache`, after which env() returns null here.
                'version' => config('app.version') ?: null,
                'commit' => config('app.commit')
                    ? substr((string) config('app.commit'), 0, 7)
                    : null,
                'php' => PHP_VERSION,
                'laravel' => app()->version(),
                'database' => config('database.default'),
                'scheduler' => [
                    'last_run' => $heartbeat,
                    // Some slack: the scheduler runs every minute, and a
                    // single delayed round is not an outage.
                    'healthy' => $heartbeatAge !== null && $heartbeatAge < 180,
                ],
            ],
            // Deferred: the lookup leaves the server and must not hold up
            // the page.
            'update' => Inertia::defer(fn () => app(UpdateCheck::class)->status()),
            'settings' => $settings,
            // Everything from config/managed.php; the interface builds its
            // fields from it, so a new group needs no change here.
            'managed' => collect(app(ManagedSettings::class)->gruppen())
                ->mapWithKeys(fn (string $gruppe) => [
                    $gruppe => app(ManagedSettings::class)->fuerOberflaeche($gruppe),
                ])
                ->all(),
            'linkSettings' => $linkSettings,
            'domains' => $domains,
            'queue' => [
                'pending' => $pendingCount,
                'failed' => $failedCount,
                'recent_failed' => $recentFailed,
            ],
            'disk' => [
                'total' => $diskTotal,
                'free' => $diskFree,
                'used_by_app' => $usedByApp,
            ],
            'branding' => [
                'app_name' => SystemSetting::appName(),
                'company' => SystemSetting::appCompany(),
                'logo' => SystemSetting::appLogoUrl() !== 'default' ? SystemSetting::appLogoUrl() : null,
                'background' => SystemSetting::appBackgroundUrl(),
                'background_veil' => SystemSetting::appBackgroundVeil(),
                'primary_color' => SystemSetting::appPrimaryColor(),
                'default_primary' => self::STANDARD_PRIMAER,
                // The derived values travel along so the preview shows what
                // actually arrives, and so the interface can warn about a
                // colour that carries no readable text.
                'palette' => BrandPalette::fromPrimary(
                    SystemSetting::appPrimaryColor() ?? self::STANDARD_PRIMAER
                ),
                'white_labelled' => SystemSetting::isWhiteLabelled(),
            ],
        ]);
    }

    /**
     * Logo, background image, name and primary colour of the installation.
     *
     * Images go to storage/app/public/branding and are reachable through
     * the storage link — they are needed on pages that are opened without
     * signing in.
     *
     * Replacing an image deletes the previous file.
     */
    public function updateBranding(Request $request): RedirectResponse
    {
        $this->requireAdmin();

        $validated = $request->validate([
            'app_name' => ['nullable', 'string', 'max:60'],
            'app_company' => ['nullable', 'string', 'max:80'],
            // Not 'image': that demands an image PHP can read and would
            // rule out SVG, which logos often come as.
            'logo' => ['nullable', 'file', 'mimes:png,jpg,jpeg,webp,svg', 'max:2048'],
            'background' => ['nullable', 'file', 'mimes:png,jpg,jpeg,webp', 'max:8192'],
            'primary_color' => ['nullable', 'string', 'regex:/^#?[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/'],
            'background_veil' => ['boolean'],
            'remove_logo' => ['boolean'],
            'remove_background' => ['boolean'],
            'reset_color' => ['boolean'],
        ]);

        $this->schreibe('app_background_veil', $request->boolean('background_veil') ? '1' : '0');

        $name = trim((string) ($validated['app_name'] ?? ''));
        $this->schreibe('app_name', $name !== '' ? $name : 'Pondshare');

        $this->schreibe('app_company', trim((string) ($validated['app_company'] ?? '')));

        if ($request->boolean('remove_logo')) {
            $this->entferneDatei(SystemSetting::appLogoUrl());
            $this->schreibe('app_logo', 'default');
        } elseif ($request->hasFile('logo')) {
            $this->entferneDatei(SystemSetting::appLogoUrl());
            $pfad = $request->file('logo')->store('branding', 'public');
            $this->schreibe('app_logo', Storage::disk('public')->url($pfad));
        }

        if ($request->boolean('remove_background')) {
            $this->entferneDatei(SystemSetting::appBackgroundUrl());
            $this->schreibe('app_background', 'default');
        } elseif ($request->hasFile('background')) {
            $this->entferneDatei(SystemSetting::appBackgroundUrl());
            $pfad = $request->file('background')->store('branding', 'public');
            $this->schreibe('app_background', Storage::disk('public')->url($pfad));
        }

        if ($request->boolean('reset_color')) {
            $this->schreibe('app_primary_color', '');
        } elseif (! empty($validated['primary_color'])) {
            $farbe = BrandPalette::normalise($validated['primary_color']);
            if ($farbe) {
                $this->schreibe('app_primary_color', $farbe);
            }
        }

        return back()->with('success', __('Branding saved.'));
    }

    private function schreibe(string $schluessel, string $wert): void
    {
        DB::table('settings')->updateOrInsert(
            ['key' => $schluessel],
            ['value' => $wert, 'updated_at' => now()]
        );
    }

    /**
     * Deletes a previously uploaded file.
     *
     * What is stored is a public address, not a path, so the part behind
     * /storage/ is cut out again. Files outside branding/ are left alone:
     * the value may have been set by hand and point somewhere else.
     */
    private function entferneDatei(?string $url): void
    {
        if (! $url || $url === 'default') {
            return;
        }

        $pfad = ltrim((string) parse_url($url, PHP_URL_PATH), '/');
        $pfad = preg_replace('#^storage/#', '', $pfad);

        if ($pfad && str_starts_with($pfad, 'branding/')) {
            Storage::disk('public')->delete($pfad);
        }
    }

    public function updateSettings(Request $request): RedirectResponse
    {
        $this->requireAdmin();

        $validated = $request->validate([
            'registration_enabled' => ['boolean'],
            'restrict_registration_to_domains' => ['boolean'],
            'sso_auto_provision' => ['boolean'],
        ]);

        DB::table('settings')->updateOrInsert(
            ['key' => 'registration_enabled'],
            ['value' => $validated['registration_enabled'] ? '1' : '0', 'updated_at' => now()]
        );

        DB::table('settings')->updateOrInsert(
            ['key' => 'restrict_registration_to_domains'],
            ['value' => $validated['restrict_registration_to_domains'] ? '1' : '0', 'updated_at' => now()]
        );

        DB::table('settings')->updateOrInsert(
            ['key' => 'sso_auto_provision'],
            ['value' => $validated['sso_auto_provision'] ? '1' : '0', 'updated_at' => now()]
        );

        return back();
    }

    public function updateLinkSettings(Request $request): RedirectResponse
    {
        $this->requireAdmin();

        $validated = $request->validate([
            'force_password_for_all_links' => ['boolean'],
            'link_password_min_length' => ['required', 'integer', 'min:4', 'max:64'],
            'require_expiry_for_links' => ['boolean'],
            'default_link_expiration_days' => ['required', 'integer', 'min:1', 'max:3650'],
            'max_links_expiration_days' => ['required', 'integer', 'min:1', 'max:3650'],
            'default_quota_gb' => ['required', 'numeric', 'min:0'],
            'quota_email_warning_threshold' => ['required', 'integer', 'min:1', 'max:100'],
        ]);

        $boolKeys = ['force_password_for_all_links', 'require_expiry_for_links'];
        foreach ($boolKeys as $key) {
            DB::table('settings')->updateOrInsert(
                ['key' => $key],
                ['value' => ($validated[$key] ?? false) ? '1' : '0', 'updated_at' => now()]
            );
        }

        $intKeys = [
            'link_password_min_length',
            'default_link_expiration_days',
            'max_links_expiration_days',
            'quota_email_warning_threshold',
        ];
        foreach ($intKeys as $key) {
            DB::table('settings')->updateOrInsert(
                ['key' => $key],
                ['value' => (string) $validated[$key], 'updated_at' => now()]
            );
        }

        // Convert GB → bytes
        $quotaBytes = (int) round($validated['default_quota_gb'] * 1024 * 1024 * 1024);
        DB::table('settings')->updateOrInsert(
            ['key' => 'default_quota_bytes'],
            ['value' => (string) $quotaBytes, 'updated_at' => now()]
        );

        return back();
    }

    public function adminOverview(): Response
    {
        $this->requireAdmin();

        $totalUsers = User::count();
        $activeUsers = User::where('active', true)->count();
        $totalPonds = Pond::count();
        $totalFiles = File::count();
        $totalStorageBytes = File::sum('size');

        $topUsers = User::withCount('ponds')
            ->select('id', 'name', 'email', 'quota_bytes')
            ->get()
            ->map(fn ($u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'used_bytes' => $u->getUsedBytes(),
                'quota_bytes' => $u->quota_bytes,
                'ponds_count' => $u->ponds_count,
            ])
            ->sortByDesc('used_bytes')
            ->values()
            ->take(10);

        return Inertia::render('settings/admin-overview', [
            'stats' => [
                'total_users' => $totalUsers,
                'active_users' => $activeUsers,
                'total_ponds' => $totalPonds,
                'total_files' => $totalFiles,
                'total_storage_bytes' => $totalStorageBytes,
            ],
            'top_users' => $topUsers,
        ]);
    }

    public function storeDomain(Request $request): RedirectResponse
    {
        $this->requireAdmin();

        $validated = $request->validate([
            'domain' => ['required', 'string', 'max:255', 'regex:/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/', 'unique:allowed_email_domains,domain'],
        ]);

        AllowedEmailDomain::create(['domain' => strtolower($validated['domain'])]);

        return back();
    }

    public function destroyDomain(AllowedEmailDomain $domain): RedirectResponse
    {
        $this->requireAdmin();

        $domain->delete();

        return back();
    }

    /**
     * Sends a test message.
     *
     * Invitations go through the queue and fail there silently, so a wrong
     * SMTP configuration would otherwise stay invisible. Sent synchronously
     * and with the error message passed through: seeing the error is the
     * whole point.
     */
    public function sendTestMail(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:255'],
        ]);

        try {
            Mail::to($data['email'])
                ->locale($request->user()?->locale ?? config('app.locale'))
                ->send(new MailConfigurationTest($request->user()?->email ?? 'system'));
        } catch (\Throwable $e) {
            return back()->with('error', __('Sending failed: :message', [
                'message' => $e->getMessage(),
            ]));
        }

        return back()->with('success', __('Test email sent to :email.', [
            'email' => $data['email'],
        ]));
    }

    public function clearFailedJobs(): RedirectResponse
    {
        $this->requireAdmin();

        try {
            DB::table('failed_jobs')->truncate();
        } catch (\Exception $e) {
            // Table may not exist
        }

        return back();
    }
}
