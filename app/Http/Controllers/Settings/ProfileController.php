<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use App\Models\File;
use App\Services\ClamAVService;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Cache;


class ProfileController extends Controller
{
    /**
     * Show the user's profile settings page.
     */
    public function edit(Request $request): Response
    {            
        return Inertia::render('settings/profile', [
            'mustVerifyEmail' => $request->user() instanceof MustVerifyEmail,
            'status' => $request->session()->get('status'),
            'canDeleteAccount' => (bool) config('pondshare.allow_account_deletion'),
        ]);
    }

    /**
     * Update the user's profile settings.
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse
    {        
        $request->user()->fill($request->validated());       

        if ($request->user()->isDirty('email')) {
            $request->user()->email_verified_at = null;
        }

        $request->user()->save();

        return to_route('profile.edit');
    }

    /**
     * Delete the user's account.
     */
    public function destroy(Request $request): RedirectResponse
    {
        // Die Oberflaeche blendet den Abschnitt aus — hier wird es
        // durchgesetzt. Ein ausgeblendeter Knopf ist keine Sperre; die
        // Adresse laesst sich auch ohne ihn aufrufen.
        abort_unless(config('pondshare.allow_account_deletion'), 403);

        $user = $request->user();
        if ($user->provider) {
            $request->validate([
                'email' => ['required', 'email'],
            ]);

            abort_unless(
                strtolower($request->email) === strtolower($user->email),
                403
            );
        } else {
            $request->validate([
                'password' => ['required', 'current_password'],
            ]);
        }

        Auth::logout();

        $user->delete();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/');
    }

    public function avatar(string $path)
    {
        $user = auth()->user();


        // Existenz prüfen
        if (! Storage::exists($user->avatar_url)) {
            abort(404);
        }

        return response()->file(
            Storage::path($user->avatar_url),
            [
                'Cache-Control' => 'private, max-age=86400',
            ]
        );
    } 

    public function security(): Response
    {            
        if(!Auth::user()->isAdmin()){
            abort(403);
        }

        $clamavEnabled = config('clamav.enabled');

        return Inertia::render('settings/security', [
            'clamavEnabled' => $clamavEnabled,
            // Fragt notfalls selbst bei clamd nach, statt auf den
            // Hintergrunddienst zu warten — sonst stünde hier bis zum
            // nächsten Lauf nur ein Strich.
            'clamav' => ClamAVService::cachedSignatureInfo(),
            // Wohin Pondshare sich verbindet. Steht hier, weil eine nicht
            // erreichbare Prüfung fast immer an dieser Adresse liegt.
            'socket' => config('clamav.socket'),
            // Was die Prüfung bisher ergeben hat. Die Einzelfälle stehen
            // unter Datei-Sicherheit; hier nur die Bilanz.
            'tally' => [
                'total' => File::count(),
                'clean' => File::where('scan_status', 'clean')->count(),
                'infected' => File::where('scan_status', 'infected')->count(),
                'failed' => File::where('scan_status', 'failed')->count(),
                'pending' => File::where('scan_status', 'pending')->count(),
                'skipped' => File::where('scan_status', 'skipped')->count(),
            ],
        ]);
    }

    /**
     * Signaturstand jetzt neu abfragen.
     *
     * Der Zeitplaner fragt alle sechs Stunden nach. Wer gerade freshclam
     * laufen sah, will nicht so lange warten — und wer eine Störung behoben
     * hat, will sofort sehen, ob es wieder geht.
     */
    public function refreshClamav(): RedirectResponse
    {
        if (! Auth::user()->isAdmin()) {
            abort(403);
        }

        ClamAVService::cachedSignatureInfo(erneuern: true);

        return back();
    }
}
