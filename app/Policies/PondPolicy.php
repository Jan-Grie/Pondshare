<?php

namespace App\Policies;

use App\Models\Pond;
use App\Models\PondCollaborator;
use App\Models\User;
use Illuminate\Auth\Access\HandlesAuthorization;

class PondPolicy
{
    use HandlesAuthorization;

    /** Does the pond belong to this user? */
    private function isOwner(User $user, Pond $pond): bool
    {
        return $pond->user_id === $user->id;
    }

    /** Is the user listed as a collaborator, whatever the permission? */
    private function isCollaborator(User $user, Pond $pond): bool
    {
        return PondCollaborator::where('pond_id', $pond->id)
            ->where('user_id', $user->id)
            ->exists();
    }

    /** Does the user have write permission on the pond? */
    private function canWrite(User $user, Pond $pond): bool
    {
        return PondCollaborator::where('pond_id', $pond->id)
            ->where('user_id', $user->id)
            ->where('permission', 'write')
            ->exists();
    }

    /**
     * Read access: owner, listed collaborator, or anybody when the pond is
     * open to the whole team.
     */
    private function hasReadAccess(User $user, Pond $pond): bool
    {
        if ($pond->isTeamVisible()) {
            return true;
        }

        return $this->isOwner($user, $pond) || $this->isCollaborator($user, $pond);
    }

    /**
     * Write access: owner, collaborator with "write", or anybody when the
     * pond is open to the team with write permission.
     *
     * An explicit collaborator permission beats the team permission.
     */
    private function hasWriteAccess(User $user, Pond $pond): bool
    {
        if ($pond->isTeamVisible() && $pond->teamPermission() === 'write') {
            return true;
        }

        return $this->isOwner($user, $pond) || $this->canWrite($user, $pond);
    }

    /** Every signed-in user may see their pond overview. */
    public function viewAny(User $user): bool
    {
        return true;
    }

    /** Viewing a pond: owner or collaborator. */
    public function view(User $user, Pond $pond): bool
    {
        return $this->hasReadAccess($user, $pond);
    }

    /**
     * Creating a pond: every signed-in user. One installation is one
     * tenant; whoever has an account may take part.
     */
    public function create(User $user): bool
    {
        return true;
    }

    /** Renaming a pond: write permission is enough. */
    public function update(User $user, Pond $pond): bool
    {
        return $this->hasWriteAccess($user, $pond);
    }

    /** Moving a pond to the bin: the owner only. */
    public function delete(User $user, Pond $pond): bool
    {
        return $this->isOwner($user, $pond);
    }

    /** Restoring a pond: the owner only. */
    public function restore(User $user, Pond $pond): bool
    {
        return $this->isOwner($user, $pond);
    }

    /** Deleting a pond for good: the owner only. */
    public function forceDelete(User $user, Pond $pond): bool
    {
        return $this->isOwner($user, $pond);
    }

    /** Downloading the whole pond as a ZIP: read permission is enough. */
    public function download(User $user, Pond $pond): bool
    {
        return $this->hasReadAccess($user, $pond);
    }

    /** Uploading files into the pond: write permission needed. */
    public function uploadFiles(User $user, Pond $pond): bool
    {
        return $this->hasWriteAccess($user, $pond);
    }

    /**
     * Creating, changing and deleting links: write permission needed.
     * Whoever may put files into the pond may also share them.
     */
    public function manageLinks(User $user, Pond $pond): bool
    {
        return $this->hasWriteAccess($user, $pond);
    }

    /** Managing members: the owner only. */
    public function manageCollaborators(User $user, Pond $pond): bool
    {
        return $this->isOwner($user, $pond);
    }
}
