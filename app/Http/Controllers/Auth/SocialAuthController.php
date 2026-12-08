<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\Role;
use App\Models\SystemSetting;
use App\Models\User;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Socialite\Contracts\User as SocialiteUser;
use Laravel\Socialite\Facades\Socialite;

class SocialAuthController extends Controller
{
    public function redirectAzure()
    {
        return Socialite::driver('azure')
            ->scopes(['openid', 'profile', 'email'])
            ->redirect();
    }

    public function callbackAzure()
    {
        try {
            $azureUser = Socialite::driver('azure')->user();
        } catch (\Throwable $e) {
            Log::warning('Azure sign-in failed', [
                'exception' => $e->getMessage(),
            ]);

            return redirect('/login')
                ->withErrors(['azure' => __('auth.social_failed')]);
        }

        $user = $this->findOrCreate($azureUser, 'azure', 'Azure User');

        if (! $user instanceof User) {
            return $user;
        }

        Auth::login($user, true);

        // Sync the avatar on every sign-in.
        $this->storeMicrosoftAvatar(
            $azureUser->token,
            $user
        );

        return redirect()->intended('/dashboard');
    }

    // -------------------------------------------------------------------
    // Google
    // -------------------------------------------------------------------

    public function redirectGoogle()
    {
        abort_unless($this->googleConfigured(), 404);

        $treiber = Socialite::driver('google')
            ->scopes(['openid', 'profile', 'email']);

        // With a domain configured, Google only offers its accounts. The
        // callback checks again — "hd" comes from the client and is a
        // convenience, not a safeguard.
        if (filled($domain = config('services.google.hosted_domain'))) {
            $treiber->with(['hd' => $domain]);
        }

        return $treiber->redirect();
    }

    public function callbackGoogle()
    {
        abort_unless($this->googleConfigured(), 404);

        try {
            $googleUser = Socialite::driver('google')->user();
        } catch (\Throwable $e) {
            Log::warning('Google sign-in failed', [
                'exception' => $e->getMessage(),
            ]);

            return redirect('/login')
                ->withErrors(['google' => __('auth.social_failed')]);
        }

        // Server-side domain check: the hd parameter on the way out is only
        // a suggestion to Google and can be left out by hand.
        if (filled($domain = config('services.google.hosted_domain'))) {
            $email = (string) $googleUser->getEmail();

            if (strcasecmp(substr(strrchr($email, '@') ?: '', 1), $domain) !== 0) {
                return redirect('/login')
                    ->withErrors(['google' => __('auth.social_domain_blocked')]);
            }
        }

        $user = $this->findOrCreate($googleUser, 'google', 'Google User');

        if (! $user instanceof User) {
            return $user;
        }

        Auth::login($user, true);

        $this->storeRemoteAvatar($googleUser->getAvatar(), $user, 'google');

        return redirect()->intended('/dashboard');
    }

    /**
     * Are the credentials configured?
     *
     * Without them the sign-in page has no button, and the route answers
     * with 404 instead of running into a Socialite error.
     */
    private function googleConfigured(): bool
    {
        return filled(config('services.google.client_id'))
            && filled(config('services.google.client_secret'))
            && filled(config('services.google.redirect'));
    }

    // -------------------------------------------------------------------
    // Shared path
    // -------------------------------------------------------------------

    /**
     * Finds the matching user or creates one.
     *
     * Returns either the user or a redirect carrying the reason:
     *
     *   - With registration turned off, only existing accounts get in.
     *   - Allowed domains apply here just as they do for password sign-in.
     *
     * An existing account always signs in, even if the rules became
     * stricter afterwards.
     */
    private function findOrCreate(
        SocialiteUser $socialUser,
        string $provider,
        string $fallbackName,
    ): User|\Illuminate\Http\RedirectResponse {
        $email = $socialUser->getEmail();

        if (! $email) {
            return redirect('/login')
                ->withErrors([$provider => __('auth.social_no_email')]);
        }

        $user = User::where('email', $email)->first();

        if ($user) {
            // A deactivated account stays deactivated. The middleware would
            // reject it too, but here the message is clearer.
            if (! $user->active) {
                return redirect('/login')
                    ->withErrors([$provider => __('auth.social_inactive')]);
            }

            // Record the provider if the account was created with a
            // password before.
            if (! $user->provider_id) {
                $user->update([
                    'provider' => $provider,
                    'provider_id' => $socialUser->getId(),
                ]);
            }

            return $user;
        }

        // From here on a new account is created.
        $erstePerson = User::count() === 0;
        $bootstrapAdmin = $erstePerson && config('pondshare.sso_bootstrap_admin');

        if (! $bootstrapAdmin) {
            // Two ways through: open registration, or the separate switch
            // for identity providers. The domain check below applies to
            // both.
            $darfAnlegen = SystemSetting::isRegistrationEnabled()
                || SystemSetting::isSsoAutoProvisionEnabled();

            if (! $darfAnlegen) {
                return redirect('/login')
                    ->withErrors([$provider => __('auth.social_registration_closed')]);
            }

            if (! SystemSetting::canRegisterEmail($email)) {
                return redirect('/login')
                    ->withErrors([$provider => __('auth.social_domain_blocked')]);
            }
        }

        $rolle = Role::where('name', $bootstrapAdmin ? 'admin' : 'default_user')
            ->value('id');

        return User::create([
            'name' => $socialUser->getName() ?: $fallbackName,
            'email' => $email,
            'password' => bcrypt(Str::random(32)),
            'email_verified_at' => now(),
            'active' => true,
            'locale' => config('pondshare.default_locale'),
            'role_id' => $rolle,
            'provider' => $provider,
            'provider_id' => $socialUser->getId(),
            'provider_token' => $socialUser->token
                ? Crypt::encryptString($socialUser->token)
                : null,
            'quota_bytes' => SystemSetting::defaultQuotaBytes(),
        ]);
    }

    /**
     * Fetches an avatar from a public address, as Google provides it.
     *
     * Downloaded instead of linked: the address points at a foreign server
     * that would otherwise learn who is working here on every page view.
     */
    private function storeRemoteAvatar(?string $url, User $user, string $provider): void
    {
        if (! $url) {
            return;
        }

        try {
            $response = Http::timeout(5)->get($url);
        } catch (\Throwable $e) {
            return;
        }

        if ($response->failed()) {
            return;
        }

        $this->speichereAvatar($response->body(), $user, $provider);
    }

    private function storeMicrosoftAvatar(string $accessToken, User $user): void
    {
        $response = Http::withToken($accessToken)
            ->get('https://graph.microsoft.com/v1.0/me/photo/$value');

        // No avatar on file: stop quietly.
        if ($response->failed()) {
            return;
        }

        $this->speichereAvatar($response->body(), $user, 'azure');
    }

    /**
     * Stores the image and replaces the previous one.
     *
     * Unchanged images are left alone — otherwise every sign-in would
     * create another file with the same content.
     *
     * Kept private under storage/app: the image belongs to the account,
     * and its UUID file name cannot be guessed.
     */
    private function speichereAvatar(string $inhalt, User $user, string $provider): void
    {
        if ($user->avatar_url && Storage::exists($user->avatar_url)) {
            $bisher = Storage::get($user->avatar_url);

            if (hash_equals(hash('sha256', (string) $bisher), hash('sha256', $inhalt))) {
                return;
            }
        }

        $pfad = "avatars/{$provider}/".Str::uuid().'.jpg';

        Storage::put($pfad, $inhalt);

        if ($user->avatar_url) {
            Storage::delete($user->avatar_url);
        }

        $user->forceFill(['avatar_url' => $pfad])->save();
    }
}
