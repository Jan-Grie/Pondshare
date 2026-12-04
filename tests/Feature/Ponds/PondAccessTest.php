<?php

use App\Models\Pond;
use App\Models\PondCollaborator;
use App\Models\User;

/**
 * Wer darf was mit einem Pond?
 *
 * Das ist die Stelle, an der ein Fehler am meisten kostet: Ein Pond, den
 * jemand sehen kann, der ihn nicht sehen soll, ist ein Datenleck — und man
 * merkt es nicht, weil nichts abstürzt.
 */
function mitarbeiter(Pond $pond, User $user, string $recht = 'read'): void
{
    PondCollaborator::create([
        'pond_id' => $pond->id,
        'user_id' => $user->id,
        'permission' => $recht,
    ]);
}

// -----------------------------------------------------------------------
// Privater Pond
// -----------------------------------------------------------------------

test('a private pond is visible to its owner', function () {
    $owner = User::factory()->create();
    $pond = Pond::factory()->for($owner)->create();

    $this->actingAs($owner)
        ->get(route('ponds.show', $pond))
        ->assertOk();
});

test('a private pond is hidden from everyone else', function () {
    $pond = Pond::factory()->create();
    $fremder = User::factory()->create();

    $this->actingAs($fremder)
        ->get(route('ponds.show', $pond))
        ->assertForbidden();
});

test('a private pond opens up to an explicit collaborator', function () {
    $pond = Pond::factory()->create();
    $gast = User::factory()->create();
    mitarbeiter($pond, $gast);

    $this->actingAs($gast)
        ->get(route('ponds.show', $pond))
        ->assertOk();
});

// -----------------------------------------------------------------------
// Team-Pond
// -----------------------------------------------------------------------

test('a team pond is visible to any signed-in user', function () {
    $pond = Pond::factory()->team()->create();
    $irgendwer = User::factory()->create();

    $this->actingAs($irgendwer)
        ->get(route('ponds.show', $pond))
        ->assertOk();
});

// -----------------------------------------------------------------------
// Loeschen bleibt beim Eigentuemer
// -----------------------------------------------------------------------

test('only the owner may delete a pond', function () {
    $owner = User::factory()->create();
    $pond = Pond::factory()->for($owner)->create();

    // Schreibrecht genuegt dafuer ausdruecklich nicht.
    $schreiber = User::factory()->create();
    mitarbeiter($pond, $schreiber, 'write');

    $this->actingAs($schreiber)
        ->delete(route('ponds.destroy', $pond))
        ->assertForbidden();

    expect(Pond::find($pond->id))->not->toBeNull();

    $this->actingAs($owner)
        ->delete(route('ponds.destroy', $pond))
        ->assertRedirect();

    expect(Pond::find($pond->id))->toBeNull();
    expect(Pond::onlyTrashed()->find($pond->id))->not->toBeNull();
});

test('a team pond may not be deleted by just anyone', function () {
    $pond = Pond::factory()->team()->create();

    $this->actingAs(User::factory()->create())
        ->delete(route('ponds.destroy', $pond))
        ->assertForbidden();

    expect(Pond::find($pond->id))->not->toBeNull();
});

// -----------------------------------------------------------------------
// Die Uebersicht zeigt nur, was man sehen darf
// -----------------------------------------------------------------------

test('the pond list leaks nothing', function () {
    $ich = User::factory()->create();

    $eigener = Pond::factory()->for($ich)->create(['name' => 'Meiner']);
    $team = Pond::factory()->team()->create(['name' => 'Team']);
    $fremd = Pond::factory()->create(['name' => 'Fremd']);

    $geteilt = Pond::factory()->create(['name' => 'Geteilt']);
    mitarbeiter($geteilt, $ich);

    $namen = collect(
        $this->actingAs($ich)
            ->get(route('ponds.index'))
            ->viewData('page')['props']['ponds']
    )->pluck('name');

    expect($namen)->toContain('Meiner', 'Team', 'Geteilt');
    expect($namen)->not->toContain('Fremd');
    expect($namen)->toHaveCount(3);
});

// -----------------------------------------------------------------------
// Gesperrte Konten
// -----------------------------------------------------------------------

test('a deactivated account reaches nothing', function () {
    $gesperrt = User::factory()->inactive()->create();
    $pond = Pond::factory()->for($gesperrt)->create();

    $this->actingAs($gesperrt)
        ->get(route('ponds.show', $pond))
        ->assertForbidden();
});
