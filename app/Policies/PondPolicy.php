<?php

namespace App\Policies;

use App\Models\Pond;
use App\Models\PondCollaborator;
use App\Models\User;
use Illuminate\Auth\Access\HandlesAuthorization;

class PondPolicy
{
    use HandlesAuthorization;

    /**
     * Ist der Nutzer Eigentümer des Ponds?
     */
    private function isOwner(User $user, Pond $pond): bool
    {
        return $pond->user_id === $user->id;
    }

    /**
     * Ist der Nutzer als Collaborator eingetragen — unabhängig vom Recht?
     */
    private function isCollaborator(User $user, Pond $pond): bool
    {
        return PondCollaborator::where('pond_id', $pond->id)
            ->where('user_id', $user->id)
            ->exists();
    }

    /**
     * Hat der Nutzer Schreibrecht auf dem Pond?
     */
    private function canWrite(User $user, Pond $pond): bool
    {
        return PondCollaborator::where('pond_id', $pond->id)
            ->where('user_id', $user->id)
            ->where('permission', 'write')
            ->exists();
    }

    /**
     * Lesender Zugriff: Eigentümer, eingetragener Collaborator — oder jeder
     * Nutzer, wenn der Pond dem ganzen Team offensteht.
     */
    private function hasReadAccess(User $user, Pond $pond): bool
    {
        if ($pond->isTeamVisible()) {
            return true;
        }

        return $this->isOwner($user, $pond) || $this->isCollaborator($user, $pond);
    }

    /**
     * Schreibender Zugriff: Eigentümer, Collaborator mit "write" — oder jeder
     * Nutzer, wenn der Pond dem Team mit Schreibrecht offensteht.
     *
     * Ein ausdrücklich eingetragenes Collaborator-Recht sticht dabei das
     * Team-Recht: Wer auf einem nur lesenden Team-Pond als "write" eingetragen
     * ist, darf schreiben.
     */
    private function hasWriteAccess(User $user, Pond $pond): bool
    {
        if ($pond->isTeamVisible() && $pond->teamPermission() === 'write') {
            return true;
        }

        return $this->isOwner($user, $pond) || $this->canWrite($user, $pond);
    }

    /**
     * Jeder angemeldete Nutzer darf seine Pond-Übersicht sehen.
     */
    public function viewAny(User $user): bool
    {
        return true;
    }

    /**
     * Pond ansehen — Eigentümer oder Collaborator.
     */
    public function view(User $user, Pond $pond): bool
    {
        return $this->hasReadAccess($user, $pond);
    }

    /**
     * Pond anlegen — jeder angemeldete Nutzer.
     *
     * Eine Installation ist ein Tenant; wer ein Konto hat, darf mitarbeiten.
     */
    public function create(User $user): bool
    {
        return true;
    }

    /**
     * Pond umbenennen — Schreibrecht genügt.
     *
     * Umbenennen ist kosmetisch und reversibel; die Oberfläche gibt den Button
     * ohnehin für Write-Collaborators frei. Löschen bleibt davon unberührt
     * beim Eigentümer.
     */
    public function update(User $user, Pond $pond): bool
    {
        return $this->hasWriteAccess($user, $pond);
    }

    /**
     * Pond in den Papierkorb legen — nur der Eigentümer.
     */
    public function delete(User $user, Pond $pond): bool
    {
        return $this->isOwner($user, $pond);
    }

    /**
     * Pond wiederherstellen — nur der Eigentümer.
     */
    public function restore(User $user, Pond $pond): bool
    {
        return $this->isOwner($user, $pond);
    }

    /**
     * Pond endgültig löschen — nur der Eigentümer.
     */
    public function forceDelete(User $user, Pond $pond): bool
    {
        return $this->isOwner($user, $pond);
    }

    /**
     * ZIP-Download des gesamten Ponds — Leserecht genügt.
     */
    public function download(User $user, Pond $pond): bool
    {
        return $this->hasReadAccess($user, $pond);
    }

    /**
     * Dateien in den Pond hochladen — Schreibrecht nötig.
     */
    public function uploadFiles(User $user, Pond $pond): bool
    {
        return $this->hasWriteAccess($user, $pond);
    }

    /**
     * Share- und Upload-Links anlegen, ändern, löschen — Schreibrecht nötig.
     *
     * Bewusste Entscheidung: Wer Dateien in den Pond legen darf, darf sie auch
     * nach außen teilen. Soll das strenger sein, hier auf isOwner() umstellen.
     */
    public function manageLinks(User $user, Pond $pond): bool
    {
        return $this->hasWriteAccess($user, $pond);
    }

    /**
     * Mitglieder verwalten — nur der Eigentümer.
     */
    public function manageCollaborators(User $user, Pond $pond): bool
    {
        return $this->isOwner($user, $pond);
    }
}
