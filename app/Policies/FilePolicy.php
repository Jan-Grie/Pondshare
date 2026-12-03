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

    /**
     * Steht der Pond der Datei dem ganzen Team offen?
     */
    private function isTeamVisible(File $file): bool
    {
        return (bool) $file->pond?->isTeamVisible();
    }

    /**
     * Darf das Team auf diesem Pond schreiben?
     */
    private function teamMayWrite(File $file): bool
    {
        return $this->isTeamVisible($file) && $file->pond->teamPermission() === 'write';
    }

    /**
     * Einzeldatei herunterladen oder Vorschau ansehen — Leserecht genügt.
     */
    public function download(User $user, File $file): bool
    {
        return $this->isTeamVisible($file)
            || $this->isOwner($user, $file)
            || $this->isCollaborator($user, $file);
    }

    /**
     * Datei in den Papierkorb legen — Schreibrecht nötig.
     */
    public function delete(User $user, File $file): bool
    {
        return $this->teamMayWrite($file)
            || $this->isOwner($user, $file)
            || $this->canWrite($user, $file);
    }

    /**
     * Datei wiederherstellen — Schreibrecht nötig.
     *
     * Spiegelt bewusst delete(): Wer eine Datei löschen darf, muss das auch
     * rückgängig machen können.
     */
    public function restore(User $user, File $file): bool
    {
        return $this->teamMayWrite($file)
            || $this->isOwner($user, $file)
            || $this->canWrite($user, $file);
    }

    /**
     * Endgültig löschen — nur der Eigentümer des Ponds.
     *
     * Bewusst strenger als delete(): unwiderruflich.
     */
    public function forceDelete(User $user, File $file): bool
    {
        return $this->isOwner($user, $file);
    }
}
