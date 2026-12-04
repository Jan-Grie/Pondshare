<?php

use App\Models\File;
use App\Models\Link;
use App\Models\Pond;
use App\Models\User;
use Illuminate\Support\Facades\Storage;

/**
 * Infizierte Dateien.
 *
 * Der ganze Sinn der Virenpruefung ist, dass ein Fund nicht mehr
 * herauskommt. Die Oberflaeche graut den Knopf aus — das genuegt nicht,
 * denn die Adresse laesst sich auch ohne Knopf aufrufen.
 */
test('a public link does not hand out an infected file', function () {
    Storage::fake('local');

    $link = Link::factory()->create();
    $datei = File::factory()->onDisk()->infected()->for($link->pond)->create();

    $this->get(route('shares.downloadFile', ['token' => $link->token, 'file' => $datei->id]))
        ->assertForbidden();
});

test('a public archive leaves infected files out', function () {
    Storage::fake('local');

    $link = Link::factory()->create();
    File::factory()->onDisk('sauber')->for($link->pond)->create(['name' => 'sauber']);
    File::factory()->onDisk('böse')->infected()->for($link->pond)->create(['name' => 'boese']);

    $antwort = $this->get(route('shares.downloadZip', $link->token));
    $antwort->assertOk();

    // Die Antwort ist eine BinaryFileResponse — das Archiv liegt als Datei
    // vor, nicht als Strom.
    $zip = new ZipArchive;
    $zip->open($antwort->baseResponse->getFile()->getPathname());
    $enthalten = [];
    for ($i = 0; $i < $zip->numFiles; $i++) {
        $enthalten[] = $zip->getNameIndex($i);
    }
    $zip->close();

    expect(implode(' ', $enthalten))->toContain('sauber');
    expect(implode(' ', $enthalten))->not->toContain('boese');
});

test('a public link does not preview an infected file', function () {
    Storage::fake('local');

    $link = Link::factory()->create();
    $datei = File::factory()->onDisk()->infected()->for($link->pond)->create([
        'mime_type' => 'text/plain',
    ]);

    $this->get(route('shares.previewFile', ['token' => $link->token, 'file' => $datei->id]))
        ->assertForbidden();
});

test('a signed-in user does not get an infected file either', function () {
    Storage::fake('local');

    $owner = User::factory()->create();
    $pond = Pond::factory()->for($owner)->create();
    $datei = File::factory()->onDisk()->infected()->for($pond)->create([
        'user_id' => $owner->id,
    ]);

    $this->actingAs($owner)
        ->get(route('files.download', $datei))
        ->assertForbidden();
});

test('a clean file still comes through', function () {
    Storage::fake('local');

    $owner = User::factory()->create();
    $pond = Pond::factory()->for($owner)->create();
    $datei = File::factory()->onDisk()->for($pond)->create([
        'user_id' => $owner->id,
    ]);

    $this->actingAs($owner)
        ->get(route('files.download', $datei))
        ->assertOk();
});
