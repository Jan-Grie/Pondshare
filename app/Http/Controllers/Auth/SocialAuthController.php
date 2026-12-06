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
            return redirect('/login')
                ->withErrors(['azure' => 'Azure Login fehlgeschlagen']);
        }

        /**
         * Wichtige Azure Felder:
         * $azureUser->getId()       -> Azure Object ID
         * $azureUser->getEmail()
         * $azureUser->getName()
         * $azureUser->user['tid']  -> Tenant ID
         */
        $user = $this->findOrCreate($azureUser, 'azure', 'Azure User');

        if (! $user instanceof User) {
            return $user;
        }

        Auth::login($user, true);

        // Avatar bei jedem Login synchronisieren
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

        // Ist eine Domain hinterlegt, zeigt Google gleich nur deren Konten
        // zur Auswahl. Geprüft wird trotzdem im Rücklauf — "hd" kommt vom
        // Client und ist damit keine Absicherung, nur eine Bequemlichkeit.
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
            Log::warning('Google-Anmeldung fehlgeschlagen', [
                'exception' => $e->getMessage(),
            ]);

            return redirect('/login')
                ->withErrors(['google' => __('auth.social_failed')]);
        }

        // Server-seitige Prüfung der Domain. Der hd-Parameter beim Hinweg
        // ist nur ein Vorschlag an Google; wer die Adresse von Hand aufruft,
        // kann ihn weglassen.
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
     * Sind die Zugangsdaten hinterlegt?
     *
     * Ohne sie gibt es den Knopf auf der Anmeldeseite nicht — und die Route
     * soll dann auch nicht erreichbar sein, statt in einen Fehler von
     * Socialite zu laufen.
     */
    private function googleConfigured(): bool
    {
        return filled(config('services.google.client_id'))
            && filled(config('services.google.client_secret'))
            && filled(config('services.google.redirect'));
    }

    // -------------------------------------------------------------------
    // Gemeinsamer Weg
    // -------------------------------------------------------------------

    /**
     * Den passenden Nutzer finden oder anlegen.
     *
     * Gibt entweder den Nutzer zurück oder eine Weiterleitung mit
     * Begründung — anlegen darf nämlich nicht jeder:
     *
     *   - Ist die Registrierung abgeschaltet, kommt nur hinein, wer schon
     *     ein Konto hat. Sonst wäre SSO eine Hintertür an der Einstellung
     *     vorbei.
     *   - Sind erlaubte Domains eingetragen, gilt das hier genauso wie bei
     *     der Anmeldung mit Passwort. Gerade bei Google ist das der
     *     Unterschied zwischen „unser Team" und „jedes Google-Konto der
     *     Welt".
     *
     * Ein bestehendes Konto meldet sich immer an: Wer schon drin ist, soll
     * nicht ausgesperrt werden, bloss weil die Regeln später enger wurden.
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
            // Ein deaktiviertes Konto bleibt deaktiviert — die Middleware
            // würde es ohnehin abweisen, aber hier ist die Begründung klarer.
            if (! $user->active) {
                return redirect('/login')
                    ->withErrors([$provider => __('auth.social_inactive')]);
            }

            // Provider nachziehen, wenn das Konto vorher mit Passwort
            // angelegt wurde.
            if (! $user->provider_id) {
                $user->update([
                    'provider' => $provider,
                    'provider_id' => $socialUser->getId(),
                ]);
            }

            return $user;
        }

        // Ab hier wird ein neues Konto angelegt.
        $erstePerson = User::count() === 0;
        $bootstrapAdmin = $erstePerson && config('pondshare.sso_bootstrap_admin');

        if (! $bootstrapAdmin) {
            // Zwei Wege führen hier durch: die offene Registrierung, oder
            // der eigene Schalter für Identitätsanbieter. Die Domainprüfung
            // darunter gilt in beiden Fällen.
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
     * Avatar von einer offenen Adresse holen, wie Google sie liefert.
     *
     * Bewusst heruntergeladen statt verlinkt: Die Adresse zeigt auf einen
     * fremden Server, und jeder Seitenaufruf verriete ihm, wer hier gerade
     * arbeitet.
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

        // Kein Avatar vorhanden → ruhig abbrechen
        if ($response->failed()) {
            return;
        }

        $this->speichereAvatar($response->body(), $user, 'azure');
    }

    /**
     * Bild ablegen und den alten Stand ersetzen.
     *
     * Der Abgleich laeuft bei jeder Anmeldung — wer sein Bild beim Anbieter
     * wechselt, hat es beim naechsten Mal auch hier. Hat sich nichts
     * geaendert, bleibt die vorhandene Datei liegen: Sonst entstuende bei
     * jeder Anmeldung eine neue Datei mit demselben Inhalt, und der
     * Dateiname im Datensatz aenderte sich ohne Grund.
     *
     * Privat unter storage/app, nicht oeffentlich: Das Bild gehoert zum
     * Konto und nicht ins offene Netz. Der Dateiname ist eine UUID und
     * damit nicht zu erraten.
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
