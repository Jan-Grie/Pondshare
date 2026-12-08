<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Services\ManagedSettings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

/**
 * Takes changes to the settings that may come from the database.
 *
 * One endpoint for every group: which fields exist and how they are
 * validated is in the catalogue (config/managed.php). A new group
 * therefore needs neither a route nor a method here.
 */
class ManagedSettingsController extends Controller
{
    public function update(Request $request, string $gruppe, ManagedSettings $einstellungen): RedirectResponse
    {
        abort_unless(Auth::user()->isAdmin(), 403);
        abort_unless(in_array($gruppe, $einstellungen->gruppen(), true), 404);

        // A locked group belongs to the environment. The interface only
        // displays it; a request sent by hand is refused here.
        abort_if($einstellungen->gesperrt($gruppe), 403, __('This area is controlled by the environment.'));

        $geprueft = $request->validate($einstellungen->regeln($gruppe));

        $einstellungen->speichern($gruppe, $geprueft);

        return back();
    }
}
