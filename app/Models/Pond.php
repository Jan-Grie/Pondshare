<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Pond extends Model
{
    use HasFactory, SoftDeletes;

    protected $table = 'ponds';

    /** Owner and explicitly listed people only. */
    public const VISIBILITY_PRIVATE = 'private';

    /** Every user of this installation. */
    public const VISIBILITY_TEAM = 'team';

    public const VISIBILITIES = [
        self::VISIBILITY_PRIVATE,
        self::VISIBILITY_TEAM,
    ];

    public const PERMISSIONS = ['read', 'write'];

    protected $fillable = [
        'user_id',
        'name',
        'visibility',
        'team_permission',
    ];

    protected $casts = [
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
        'deleted_at' => 'datetime',
    ];

    protected $attributes = [
        'visibility' => self::VISIBILITY_PRIVATE,
        'team_permission' => 'write',
    ];

    /**
     * Ponds a user has access to.
     *
     * Covers the same three cases as PondPolicy::hasReadAccess — ownership,
     * team visibility, explicit collaborator entry. Meant for queries that
     * return a list; the policy still decides about the single pond.
     */
    public function scopeAccessibleBy($query, User $user)
    {
        return $query->where(function ($q) use ($user) {
            $q->where('user_id', $user->id)
                ->orWhere('visibility', self::VISIBILITY_TEAM)
                ->orWhereHas('collaborators', fn ($c) => $c->where('user_id', $user->id));
        });
    }

    /** Is the pond open to the whole team? */
    public function isTeamVisible(): bool
    {
        return $this->visibility === self::VISIBILITY_TEAM;
    }

    /**
     * Permission team members have on a team pond.
     *
     * Meaningless for private ponds.
     */
    public function teamPermission(): string
    {
        return $this->team_permission === 'read' ? 'read' : 'write';
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function files()
    {
        return $this->hasMany(File::class);
    }

    public function links()
    {
        return $this->hasMany(Link::class);
    }

    /** Links that allow a download. */
    public function downloadLinks()
    {
        return $this->hasMany(Link::class)->where('can_download', true);
    }

    /** Links that allow an upload. */
    public function uploadLinks()
    {
        return $this->hasMany(Link::class)->where('can_upload', true);
    }

    public function collaborators()
    {
        return $this->hasMany(PondCollaborator::class);
    }

    public function activeFileCount(): int
    {
        return $this->files()->whereNull('deleted_at')->count();
    }

    public function activeFilesSize(): int
    {
        return (int) $this->files()
            ->whereNull('deleted_at')
            ->sum('size');
    }

    public function isTrashed(): bool
    {
        return $this->trashed();
    }

    public function moveToTrash(): bool
    {
        return $this->delete();
    }

    public function restoreFromTrash(): bool
    {
        return $this->restore();
    }
}
