<?php

use App\Models\File;
use App\Models\Link;
use App\Models\Pond;
use Illuminate\Support\Facades\Storage;

/**
 * Oeffentliche Links.
 *
 * Hier gibt die Anwendung Dateizugriff heraus, ohne dass jemand ein Konto
 * braucht. Jede Regel, die das eingrenzt — Ablauf, Passwort, was der Link
 * ueberhaupt darf — muss halten, auch wenn man die Adresse direkt aufruft.
 */

// -----------------------------------------------------------------------
// Ablauf
// -----------------------------------------------------------------------

test('a live link opens its file list', function () {
    $link = Link::factory()->create();

    $this->get(route('shares.show', $link->token))
        ->assertOk();
});

test('an expired link gives nothing away', function () {
    $link = Link::factory()->expired()->create();

    $antwort = $this->get(route('shares.show', $link->token));

    $antwort->assertOk();
    // Die Seite kommt, aber es ist die Absage — nicht die Dateiliste.
    expect($antwort->viewData('page')['component'])
        ->toBe('public/share-expired');
});

test('an expired link does not hand out the archive', function () {
    $link = Link::factory()->expired()->create();

    $this->get(route('shares.downloadZip', $link->token))
        ->assertNotFound();
});

test('an unknown token is simply not there', function () {
    $this->get(route('shares.show', 'gibtsnicht'))
        ->assertNotFound();
});

// -----------------------------------------------------------------------
// Passwort
// -----------------------------------------------------------------------

test('a protected link asks before it shows anything', function () {
    $link = Link::factory()->withPassword()->create();

    $antwort = $this->get(route('shares.show', $link->token));

    expect($antwort->viewData('page')['component'])
        ->toBe('public/share-password');

    // Der Pond-Name darf auf der Passwortseite stehen, die Dateien nicht.
    expect($antwort->viewData('page')['props'])->not->toHaveKey('files');
});

test('the wrong password changes nothing', function () {
    $link = Link::factory()->withPassword('richtig123')->create();

    $this->post(route('shares.verifyPassword', $link->token), [
        'password' => 'falsch',
    ])->assertSessionHasErrors('password');

    expect($this->get(route('shares.show', $link->token))
        ->viewData('page')['component'])->toBe('public/share-password');
});

test('the right password opens the list', function () {
    $link = Link::factory()->withPassword('richtig123')->create();

    $this->post(route('shares.verifyPassword', $link->token), [
        'password' => 'richtig123',
    ])->assertRedirect();

    expect($this->get(route('shares.show', $link->token))
        ->viewData('page')['component'])->toBe('public/show');
});

test('the archive stays shut without the password', function () {
    $link = Link::factory()->withPassword()->create();

    // Nicht 403, sondern zurueck zur Passwortabfrage — wer die Adresse des
    // Archivs raet, soll die Eingabe sehen, nicht eine Fehlermeldung.
    // Entscheidend ist, dass keine Datei herauskommt.
    $this->get(route('shares.downloadZip', $link->token))
        ->assertRedirect(route('shares.show', $link->token));
});

test('the archive opens once the password is in', function () {
    Storage::fake('local');

    $link = Link::factory()->withPassword('richtig123')->create();
    File::factory()->onDisk()->for($link->pond)->create();

    $this->post(route('shares.verifyPassword', $link->token), [
        'password' => 'richtig123',
    ]);

    $this->get(route('shares.downloadZip', $link->token))
        ->assertOk()
        ->assertHeader('content-type', 'application/zip');
});

// Hier stand bis Dezember 2026 ein 500er: ZipArchive schreibt ein Archiv
// ohne Eintraege gar nicht erst, der Download lief danach gegen eine Datei,
// die es nicht gibt.
test('an empty pond does not blow up the archive download', function () {
    Storage::fake('local');

    $link = Link::factory()->create();

    $this->get(route('shares.downloadZip', $link->token))
        ->assertRedirect(route('shares.show', $link->token));
});

// -----------------------------------------------------------------------
// Was der Link darf
// -----------------------------------------------------------------------

test('an upload-only link does not hand out files', function () {
    $link = Link::factory()->uploadOnly()->create();

    // /shares auf einen reinen Upload-Link leitet auf die Upload-Ansicht —
    // die Dateiliste gibt es dort nicht.
    expect($this->get(route('shares.show', $link->token))
        ->viewData('page')['component'])->not->toBe('public/show');
});

test('an upload-only link refuses the archive', function () {
    $link = Link::factory()->uploadOnly()->create();

    $this->get(route('shares.downloadZip', $link->token))
        ->assertForbidden();
});

test('a download-only link refuses uploads', function () {
    $link = Link::factory()->create(); // nur Download

    $this->post(route('shares.handleUpload', $link->token), [])
        ->assertForbidden();
});

// -----------------------------------------------------------------------
// Ein Link gilt nur fuer seinen eigenen Pond
// -----------------------------------------------------------------------

test('a link cannot reach into another pond', function () {
    $fremderPond = Pond::factory()->create();
    $link = Link::factory()->create();

    expect($link->pond_id)->not->toBe($fremderPond->id);

    $props = $this->get(route('shares.show', $link->token))
        ->viewData('page')['props'];

    expect($props['pond']['id'])->toBe($link->pond_id);
});
