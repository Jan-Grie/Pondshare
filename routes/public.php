<?php

use App\Http\Controllers\ChunkedUploadController;
use App\Http\Controllers\PublicLinkController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/demo/share-demo', function () {
    return Inertia::render('public/show');
})->name('demo.share');

/*
|--------------------------------------------------------------------------
| Public link access
|--------------------------------------------------------------------------
|
| What is allowed is decided by the link itself (can_download /
| can_upload), not by the route. PublicLinkController checks it.
|
| Both prefixes stay so links that are already out keep working:
|   /shares/{token}  — historically download links
|   /uploads/{token} — historically upload links
|
| New links that allow downloading are handed out under /shares, pure
| upload links under /uploads.
|
*/

// --- /shares --------------------------------------------------------------

Route::get('/shares/{token}', [PublicLinkController::class, 'show'])
    ->name('shares.show');

Route::post('/shares/{token}/verify-password', [PublicLinkController::class, 'verifyPassword'])
    ->name('shares.verifyPassword');

Route::post('/shares/{token}/uploader', [PublicLinkController::class, 'storeUploaderName'])
    ->name('shares.uploader.store');

Route::get('/shares/{token}/files/{file}/download', [PublicLinkController::class, 'downloadFile'])
    ->name('shares.downloadFile');

Route::get('/shares/{token}/download-zip', [PublicLinkController::class, 'downloadZip'])
    ->name('shares.downloadZip');

Route::get('/shares/{token}/files/{file}/preview', [PublicLinkController::class, 'previewFile'])
    ->name('shares.previewFile');

// A link that allows both takes uploads under the same prefix.
Route::post('/shares/{token}/upload', [PublicLinkController::class, 'handleUpload'])
    ->name('shares.handleUpload');

Route::delete('/shares/{token}/files/{file}', [PublicLinkController::class, 'deleteUploadedFile'])
    ->name('shares.files.delete');

// --- Chunked upload through a link ----------------------------------------
// The chunk, status and finish routes are the same as in the internal
// area; only opening a session goes through the link token.

Route::post('/shares/{token}/uploads', [ChunkedUploadController::class, 'beginForLink'])
    ->name('shares.uploads.begin');

Route::post('/uploads-public/{token}/chunk', [ChunkedUploadController::class, 'chunk'])
    ->name('public.uploads.chunk');

Route::get('/uploads-public/{token}/status', [ChunkedUploadController::class, 'status'])
    ->name('public.uploads.status');

Route::post('/uploads-public/{token}/complete', [ChunkedUploadController::class, 'complete'])
    ->name('public.uploads.complete');

Route::delete('/uploads-public/{token}', [ChunkedUploadController::class, 'abort'])
    ->name('public.uploads.abort');

// --- /uploads -------------------------------------------------------------

Route::get('/uploads/{token}', [PublicLinkController::class, 'show'])
    ->name('uploads.show');

Route::post('/uploads/{token}/verify-password', [PublicLinkController::class, 'verifyPassword'])
    ->name('uploads.verifyPassword');

Route::post('/uploads/{token}/upload', [PublicLinkController::class, 'handleUpload'])
    ->name('uploads.handleUpload');

Route::post('/uploads/{token}/begin-chunked', [ChunkedUploadController::class, 'beginForLink'])
    ->name('uploads.beginChunked');

Route::post('/uploads/{token}/uploader', [PublicLinkController::class, 'storeUploaderName'])
    ->name('uploads.uploader.store');

Route::delete('/uploads/{token}/files/{file}', [PublicLinkController::class, 'deleteUploadedFile'])
    ->name('uploads.files.delete');

// Downloading through a /uploads path works if the link allows it.
Route::get('/uploads/{token}/files/{file}/download', [PublicLinkController::class, 'downloadFile'])
    ->name('uploads.downloadFile');

Route::get('/uploads/{token}/download-zip', [PublicLinkController::class, 'downloadZip'])
    ->name('uploads.downloadZip');
