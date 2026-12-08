<?php

use App\Http\Controllers\Auth\SocialAuthController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\SearchController;
use App\Http\Controllers\Settings\ProfileController;
use Illuminate\Support\Facades\Route;

/**
 * The root redirects instead of showing a page of its own.
 *
 * Whoever has an account wants the dashboard; whoever has none should sign
 * in. Recipients of a share arrive through their link and never pass here.
 */
Route::get('/', function () {
    return redirect()->route(auth()->check() ? 'dashboard' : 'login');
})->name('home');

Route::middleware(['auth', 'verified', 'password.change', 'activated'])->group(function () {

    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');
    Route::get('/usage', [DashboardController::class, 'usage'])->name('usage');

    Route::get('/search', [SearchController::class, 'index'])->name('search.index');

    // Route::get('bin', function () {
    //     return Inertia::render('bin');
    // })->name('bin');
});

// Route::get('/debug/errors/{code}', function (string $code) {
//     return match ($code) {
//         '403' => abort(403),
//         '404' => abort(404),
//         '500' => throw new \RuntimeException('Test 500'),
//         '503' => abort(503),
//         default => abort(404),
//     };
// })->whereIn('code', ['403', '404', '500', '503']);

Route::get('/auth/azure/redirect', [SocialAuthController::class, 'redirectAzure'])
    ->name('auth.azure.redirect');

Route::get('/auth/azure/callback', [SocialAuthController::class, 'callbackAzure'])
    ->name('auth.azure.callback');

// Without credentials both answer with 404 — see the controller.
Route::get('/auth/google/redirect', [SocialAuthController::class, 'redirectGoogle'])
    ->name('auth.google.redirect');

Route::get('/auth/google/callback', [SocialAuthController::class, 'callbackGoogle'])
    ->name('auth.google.callback');

Route::middleware(['auth', 'verified', 'password.change', 'activated'])->group(function () {
    Route::get('/avatars/{path}', [ProfileController::class, 'avatar'])
        ->where('path', '.*')
        ->name('avatar.show');
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
require __DIR__.'/bin.php';
require __DIR__.'/ponds.php';
require __DIR__.'/public.php';
