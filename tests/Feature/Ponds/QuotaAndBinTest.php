<?php

use App\Models\File;
use App\Models\Pond;
use App\Models\User;

/**
 * Kontingent und Papierkorb.
 *
 * Beides rechnet mit Groessen, und beides faellt still aus, wenn sich die
 * Rechnung verschiebt: Ein Kontingent, das zu viel durchlaesst, merkt man
 * erst, wenn die Platte voll ist.
 */

// -----------------------------------------------------------------------
// Kontingent
// -----------------------------------------------------------------------

test('without a limit everything fits', function () {
    $user = User::factory()->create(['quota_bytes' => null]);

    expect($user->hasQuotaLimit())->toBeFalse();
    expect($user->canStore(PHP_INT_MAX))->toBeTrue();
    expect($user->QuotaRemaining())->toBeNull();
    expect($user->quotaPercent())->toBe(0.0);
});

test('a limit counts what is already there', function () {
    $user = User::factory()->create(['quota_bytes' => 1000]);
    $pond = Pond::factory()->for($user)->create();

    File::factory()->for($pond)->create(['user_id' => $user->id, 'size' => 600]);

    expect($user->usedQuota())->toBe(600);
    expect($user->QuotaRemaining())->toBe(400);
    expect($user->canStore(400))->toBeTrue();
    expect($user->canStore(401))->toBeFalse();
});

// Der Papierkorb belegt weiter Platz — sonst waere Loeschen eine
// Moeglichkeit, das Kontingent zu umgehen, ohne etwas freizugeben.
test('files in the bin still count against the quota', function () {
    $user = User::factory()->create(['quota_bytes' => 1000]);
    $pond = Pond::factory()->for($user)->create();

    $datei = File::factory()->for($pond)->create([
        'user_id' => $user->id,
        'size' => 600,
    ]);

    $datei->delete();

    expect(File::find($datei->id))->toBeNull();
    expect($user->usedQuota())->toBe(600);
    expect($user->canStore(500))->toBeFalse();
});

test('the percentage survives a quota of zero', function () {
    $user = User::factory()->create(['quota_bytes' => 0]);

    // Keine Division durch null — 0 heisst hier nicht "unbegrenzt", sondern
    // "nichts erlaubt", und die Anzeige muss trotzdem eine Zahl liefern.
    expect($user->quotaPercent())->toBe(0.0);
});

// -----------------------------------------------------------------------
// Papierkorb
// -----------------------------------------------------------------------

test('a deleted pond is restorable and then gone again', function () {
    $owner = User::factory()->create();
    $pond = Pond::factory()->for($owner)->create();

    $this->actingAs($owner)->delete(route('ponds.destroy', $pond));

    expect(Pond::find($pond->id))->toBeNull();
    expect(Pond::onlyTrashed()->find($pond->id))->not->toBeNull();

    $this->actingAs($owner)->post(route('bin.ponds.restore', $pond->id));

    expect(Pond::find($pond->id))->not->toBeNull();
});

test('the bin shows only your own things', function () {
    $ich = User::factory()->create();
    $andere = User::factory()->create();

    $meiner = Pond::factory()->for($ich)->create(['name' => 'Meiner']);
    $fremder = Pond::factory()->for($andere)->create(['name' => 'Fremder']);

    $meiner->delete();
    $fremder->delete();

    $props = $this->actingAs($ich)
        ->get(route('bin.index'))
        ->viewData('page')['props'];

    $namen = collect($props['trashedPonds'])->pluck('name');

    expect($namen)->toContain('Meiner');
    expect($namen)->not->toContain('Fremder');
});

test('emptying the bin leaves other peoples things alone', function () {
    $ich = User::factory()->create();
    $andere = User::factory()->create();

    $meiner = Pond::factory()->for($ich)->create();
    $fremder = Pond::factory()->for($andere)->create();

    $meiner->delete();
    $fremder->delete();

    $this->actingAs($ich)->delete(route('bin.empty'));

    expect(Pond::onlyTrashed()->find($meiner->id))->toBeNull();
    expect(Pond::onlyTrashed()->find($fremder->id))->not->toBeNull();
});

test('nobody may permanently delete another persons pond', function () {
    $andere = User::factory()->create();
    $fremder = Pond::factory()->for($andere)->create();
    $fremder->delete();

    $this->actingAs(User::factory()->create())
        ->delete(route('bin.ponds.forceDelete', $fremder->id))
        ->assertForbidden();

    expect(Pond::onlyTrashed()->find($fremder->id))->not->toBeNull();
});
