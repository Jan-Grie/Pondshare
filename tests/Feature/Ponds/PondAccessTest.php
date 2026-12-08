<?php

use App\Models\Pond;
use App\Models\PondCollaborator;
use App\Models\User;

/**
 * Who may do what with a pond?
 *
 * This is where a mistake costs the most: a pond somebody can see who
 * should not is a data leak, and it goes unnoticed because nothing
 * crashes.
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
// Deleting stays with the owner
// -----------------------------------------------------------------------

test('only the owner may delete a pond', function () {
    $owner = User::factory()->create();
    $pond = Pond::factory()->for($owner)->create();

    // Write permission explicitly is not enough for this.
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
// The overview only shows what may be seen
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
// Deactivated accounts
// -----------------------------------------------------------------------

test('a deactivated account reaches nothing', function () {
    $gesperrt = User::factory()->inactive()->create();
    $pond = Pond::factory()->for($gesperrt)->create();

    $this->actingAs($gesperrt)
        ->get(route('ponds.show', $pond))
        ->assertForbidden();
});
