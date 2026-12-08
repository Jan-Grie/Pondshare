<?php

namespace App\Policies;

use App\Models\File;
use App\Models\PondCollaborator;
use App\Models\User;
use Illuminate\Auth\Access\HandlesAuthorization;

class FilePolicy
{
    use HandlesAuthorization;

    private function isOwner(User $user, File $file): bool
    {
        return $file->pond->user_id === $user->id;
    }

    private function isCollaborator(User $user, File $file): bool
    {
        return PondCollaborator::where('pond_id', $file->pond_id)
            ->where('user_id', $user->id)
            ->exists();
    }

    private function canWrite(User $user, File $file): bool
    {
        return PondCollaborator::where('pond_id', $file->pond_id)
            ->where('user_id', $user->id)
            ->where('permission', 'write')
            ->exists();
    }

    /** Is the pond of this file open to the whole team? */
    private function isTeamVisible(File $file): bool
    {
        return (bool) $file->pond?->isTeamVisible();
    }

    /** May the team write on this pond? */
    private function teamMayWrite(File $file): bool
    {
        return $this->isTeamVisible($file) && $file->pond->teamPermission() === 'write';
    }

    /** Downloading or previewing a file: read permission is enough. */
    public function download(User $user, File $file): bool
    {
        return $this->isTeamVisible($file)
            || $this->isOwner($user, $file)
            || $this->isCollaborator($user, $file);
    }

    /** Moving a file to the bin: write permission needed. */
    public function delete(User $user, File $file): bool
    {
        return $this->teamMayWrite($file)
            || $this->isOwner($user, $file)
            || $this->canWrite($user, $file);
    }

    /**
     * Restoring a file: write permission needed.
     *
     * Mirrors delete(): whoever may delete a file has to be able to undo
     * that as well.
     */
    public function restore(User $user, File $file): bool
    {
        return $this->teamMayWrite($file)
            || $this->isOwner($user, $file)
            || $this->canWrite($user, $file);
    }

    /**
     * Deleting for good: the owner of the pond only.
     *
     * Stricter than delete() on purpose: this cannot be undone.
     */
    public function forceDelete(User $user, File $file): bool
    {
        return $this->isOwner($user, $file);
    }
}
