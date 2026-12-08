<?php

use App\Http\Controllers\ChunkedUploadController;
use App\Http\Controllers\LinkController;
use App\Http\Controllers\PondController;
use App\Http\Controllers\PondFileController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified', 'password.change', 'activated'])->group(function () {

    Route::get('/ponds', [PondController::class, 'index'])->name('ponds.index');
    Route::get('/ponds/{id}', [PondController::class, 'show'])->name('ponds.show');

    Route::delete('/ponds/{pond}', [PondController::class, 'destroy'])->name('ponds.destroy');

    Route::post('/ponds', [PondController::class, 'store'])->name('ponds.store');

    Route::post('/ponds/{pond}/files', [App\Http\Controllers\PondFileController::class, 'store'])
        ->name('ponds.files.store');

    Route::get('/files/{file}/preview-info', [PondFileController::class, 'previewInfo'])
        ->name('files.previewInfo');

    Route::delete('/ponds/files/{file}', [PondFileController::class, 'destroy'])->name('ponds.files.destroy');
    Route::post('/ponds/files/{id}/restore', [PondFileController::class, 'restore'])->name('ponds.files.restore');

    Route::put('/ponds/{pond}', [PondController::class, 'update'])->name('ponds.update');

    Route::get('/files/{file}/preview', [PondFileController::class, 'preview'])->name('files.preview');
    Route::get('/files/{file}/download', [PondFileController::class, 'download'])->name('files.download');
    Route::get('/ponds/{pond}/download-zip', [PondFileController::class, 'downloadZip'])->name('ponds.downloadZip');

    // --- Chunked upload ---------------------------------------------------
    // Large files are transferred in chunks; if the connection breaks, the
    // transfer continues at the last confirmed offset.

    Route::post('/ponds/{pond}/uploads', [ChunkedUploadController::class, 'beginForPond'])
        ->name('ponds.uploads.begin');

    Route::post('/uploads/{token}/chunk', [ChunkedUploadController::class, 'chunk'])
        ->name('uploads.chunk');

    Route::get('/uploads/{token}/status', [ChunkedUploadController::class, 'status'])
        ->name('uploads.status');

    Route::post('/uploads/{token}/complete', [ChunkedUploadController::class, 'complete'])
        ->name('uploads.complete');

    Route::delete('/uploads/{token}', [ChunkedUploadController::class, 'abort'])
        ->name('uploads.abort');

    // --- Links -----------------------------------------------------------
    // One route group instead of two. What a link may do is stored in
    // can_download / can_upload.

    Route::post('/ponds/{pond}/links', [LinkController::class, 'store'])
        ->name('ponds.links.store');

    Route::put('/ponds/{pond}/links/{link}', [LinkController::class, 'update'])
        ->name('ponds.links.update');

    Route::delete('/ponds/{pond}/links/{link}', [LinkController::class, 'destroy'])
        ->name('ponds.links.destroy');

    Route::patch('/links/{link}/extend', [LinkController::class, 'extend'])
        ->name('links.extend');

    Route::post('/ponds/{pond}/links/{link}/resend', [LinkController::class, 'resend'])
        ->name('ponds.links.resend');

});
