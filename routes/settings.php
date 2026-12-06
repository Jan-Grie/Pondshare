<?php

use App\Http\Controllers\FileSecurityController;
use App\Http\Controllers\PondCollaboratorController;
use App\Http\Controllers\Settings\ManagedSettingsController;
use App\Http\Controllers\Settings\PasswordController;
use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\Settings\SystemManagementController;
use App\Http\Controllers\Settings\TwoFactorAuthenticationController;
use App\Http\Controllers\Settings\UserManagementController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::middleware('auth')->group(function () {
    Route::redirect('settings', '/settings/profile');

    Route::get('settings/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('settings/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('settings/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');

    Route::get('settings/security', [ProfileController::class, 'security'])->name('profile.security');
    Route::post('settings/security/refresh', [ProfileController::class, 'refreshClamav'])->name('profile.security.refresh');

    Route::get('settings/password', [PasswordController::class, 'edit'])->name('user-password.edit');

    Route::put('settings/password', [PasswordController::class, 'update'])
        ->middleware('throttle:6,1')
        ->name('user-password.update');

    Route::get('settings/appearance', function () {
        return Inertia::render('settings/appearance');
    })->name('appearance.edit');

    Route::get('settings/two-factor', [TwoFactorAuthenticationController::class, 'show'])
        ->name('two-factor.show');

    Route::get('settings/system', [SystemManagementController::class, 'index'])->name('system.management');
    Route::patch('settings/system', [SystemManagementController::class, 'updateSettings'])->name('system.settings.update');
    Route::patch('settings/system/link-settings', [SystemManagementController::class, 'updateLinkSettings'])->name('system.link-settings.update');

    // Ein Endpunkt fuer alle Bereiche aus config/managed.php — ein neuer
    // Bereich braucht hier keine Zeile.
    Route::patch('settings/system/managed/{gruppe}', [ManagedSettingsController::class, 'update'])->name('system.managed.update');
    // POST statt PATCH: Hier werden Dateien mitgeschickt, und PHP liest
    // multipart-Koerper nur bei POST aus.
    Route::post('settings/system/branding', [SystemManagementController::class, 'updateBranding'])->name('system.branding.update');
    Route::post('settings/system/test-mail', [SystemManagementController::class, 'sendTestMail'])->name('system.test-mail');
    Route::post('settings/system/domains', [SystemManagementController::class, 'storeDomain'])->name('system.domains.store');
    Route::delete('settings/system/domains/{domain}', [SystemManagementController::class, 'destroyDomain'])->name('system.domains.destroy');
    Route::delete('settings/system/failed-jobs', [SystemManagementController::class, 'clearFailedJobs'])->name('system.failed-jobs.clear');

    Route::get('settings/admin-overview', [SystemManagementController::class, 'adminOverview'])->name('admin.overview');

    Route::post('ponds/{pond}/collaborators', [PondCollaboratorController::class, 'store'])->name('ponds.collaborators.store');
    Route::delete('ponds/{pond}/collaborators/{user}', [PondCollaboratorController::class, 'destroy'])->name('ponds.collaborators.destroy');

    Route::get('settings/users', [UserManagementController::class, 'index'])->name('users.management');
    Route::post('settings/users', [UserManagementController::class, 'store'])->name('users.store');
    Route::patch('settings/users/{user}', [UserManagementController::class, 'update'])->name('users.update');
    Route::delete('settings/users/{user}', [UserManagementController::class, 'destroy'])->name('users.destroy');
    Route::post('settings/users/{user}/reset-password', [UserManagementController::class, 'resetPassword'])->name('users.reset-password');

    Route::get('admin/file-security', [FileSecurityController::class, 'index'])->name('admin.file-security.index');
    Route::delete('admin/file-security/{file}', [FileSecurityController::class, 'destroy'])->name('admin.file-security.destroy');
    Route::post('admin/file-security/{file}/rescan', [FileSecurityController::class, 'rescan'])->name('admin.file-security.rescan');
});
