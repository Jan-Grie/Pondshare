<?php

use App\Models\File;
use App\Models\Link;
use App\Models\Pond;
use Illuminate\Support\Facades\Storage;

/**
 * Public links.
 *
 * This is where the application hands out access to files without anybody
 * needing an account. Every rule that narrows it down — expiry, password,
 * what the link may do at all — has to hold when the address is called
 * directly.
 */

// -----------------------------------------------------------------------
// Expiry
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
    // The page arrives, but it is the refusal, not the file list.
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
// Password
// -----------------------------------------------------------------------

test('a protected link asks before it shows anything', function () {
    $link = Link::factory()->withPassword()->create();

    $antwort = $this->get(route('shares.show', $link->token));

    expect($antwort->viewData('page')['component'])
        ->toBe('public/share-password');

    // The pond name may appear on the password page, the files may not.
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

    // Not 403 but back to the password prompt — whoever guesses the
    // address of the archive should see the input, not an error. What
    // matters is that no file comes out.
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

// ZipArchive does not write an archive without entries, so the download
// would run against a file that does not exist.
test('an empty pond does not blow up the archive download', function () {
    Storage::fake('local');

    $link = Link::factory()->create();

    $this->get(route('shares.downloadZip', $link->token))
        ->assertRedirect(route('shares.show', $link->token));
});

// -----------------------------------------------------------------------
// What the link may do
// -----------------------------------------------------------------------

test('an upload-only link does not hand out files', function () {
    $link = Link::factory()->uploadOnly()->create();

    // /shares on an upload-only link redirects to the upload view, which
    // has no file list.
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
// A link only counts for its own pond
// -----------------------------------------------------------------------

test('a link cannot reach into another pond', function () {
    $fremderPond = Pond::factory()->create();
    $link = Link::factory()->create();

    expect($link->pond_id)->not->toBe($fremderPond->id);

    $props = $this->get(route('shares.show', $link->token))
        ->viewData('page')['props'];

    expect($props['pond']['id'])->toBe($link->pond_id);
});
