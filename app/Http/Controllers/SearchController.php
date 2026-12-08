<?php

namespace App\Http\Controllers;

use App\Http\Requests\SearchRequest;
use App\Models\File;
use App\Models\Link;
use App\Models\Pond;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class SearchController extends Controller
{
    /**
     * Case-insensitive LIKE operator for the active driver.
     *
     * PostgreSQL compares case-sensitively with LIKE, MySQL and SQLite do
     * not. Without ILIKE the search would silently become stricter on
     * Postgres.
     *
     * The trigram indexes (gin_trgm_ops) work with ILIKE as well as LIKE.
     */
    private function likeOperator(): string
    {
        return DB::connection()->getDriverName() === 'pgsql' ? 'ilike' : 'like';
    }

    public function index(SearchRequest $request): JsonResponse
    {
        $data = $request->validated();
        $query = trim($data['query']);
        $limit = $data['limit'] ?? 10;
        $like = $this->likeOperator();

        // If the query is empty, return an empty result set
        if ($query === '') {
            return response()->json([
                'ponds' => [],
                'files' => [],
                'links' => [],
                'upload_links' => [],
                'users' => [],
            ]);
        }

        $user = auth()->user();

        // Access means: own pond, team pond or explicit collaborator entry.
        // The same rule as in PondPolicy, through the scope so it is not
        // written out a second time.
        $ponds = Pond::query()
            ->accessibleBy($user)
            ->where('name', $like, "%{$query}%")
            ->limit($limit)
            ->get(['id', 'name']);

        $files = File::query()
            ->with('pond:id,name,user_id')
            ->where('name', $like, "%{$query}%")
            ->whereHas('pond', fn ($p) => $p->accessibleBy($user))
            ->limit($limit)
            ->get(['id', 'name', 'extension', 'pond_id'])
            ->map(fn ($file) => [
                'id' => $file->id,
                'name' => $file->name,
                'extension' => $file->extension,
                'pond_id' => $file->pond_id,
                'pond_name' => $file->pond?->name,
            ]);

        // There is only one link table. The interface still distinguishes
        // download from upload hits, so the results are split by
        // capability.
        //
        // Links point at files of the pond, so read access to the pond is
        // enough — whoever may see it may also find its links.
        $allLinks = Link::query()
            ->with('pond:id,name,user_id')
            ->where('name', $like, "%{$query}%")
            ->whereHas('pond', fn ($p) => $p->accessibleBy($user))
            ->limit($limit * 2)
            ->get(['id', 'name', 'pond_id', 'can_download', 'can_upload']);

        $presentLink = fn ($link) => [
            'id' => $link->id,
            'title' => $link->name,
            'pond_id' => $link->pond_id,
            'pond_name' => $link->pond?->name,
        ];

        $links = $allLinks->where('can_download', true)->take($limit)->map($presentLink)->values();
        $uploadLinks = $allLinks->where('can_upload', true)->take($limit)->map($presentLink)->values();

        $users = [];
        if ($user?->isAdmin()) {
            $users = User::query()
                ->where(fn ($w) => $w
                    ->where('name', $like, "%{$query}%")
                    ->orWhere('email', $like, "%{$query}%")
                )
                ->limit($limit)
                ->get(['id', 'name', 'email']);
        }

        return response()->json([
            'ponds' => $ponds,
            'files' => $files,
            'links' => $links,
            'upload_links' => $uploadLinks,
            'users' => $users,
        ]);

    }
}
