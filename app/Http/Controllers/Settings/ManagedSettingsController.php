<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Services\ManagedSettings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

/**
 * Nimmt Änderungen an den Einstellungen entgegen, die aus der Datenbank
 * kommen dürfen.
 *
 * Ein Endpunkt für alle Bereiche: Welche Felder es gibt und wie sie
 * geprüft werden, steht im Verzeichnis (config/managed.php). Ein neuer
 * Bereich braucht deshalb weder eine Route noch eine Methode hier.
 */
class ManagedSettingsController extends Controller
{
    public function update(Request $request, string $gruppe, ManagedSettings $einstellungen): RedirectResponse
    {
        abort_unless(Auth::user()->isAdmin(), 403);
        abort_unless(in_array($gruppe, $einstellungen->gruppen(), true), 404);

        // Ein gesperrter Bereich gehört der Umgebung. Die Oberfläche zeigt
        // ihn ohnehin nur an — wer die Anfrage von Hand schickt, bekommt
        // hier die Absage.
        abort_if($einstellungen->gesperrt($gruppe), 403, __('This area is controlled by the environment.'));

        $geprueft = $request->validate($einstellungen->regeln($gruppe));

        $einstellungen->speichern($gruppe, $geprueft);

        return back();
    }
}
