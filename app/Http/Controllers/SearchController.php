<?php

namespace App\Http\Controllers;


use App\Http\Requests\SearchRequest;
use App\Models\Pond;
use App\Models\File;
use App\Models\Link;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class SearchController extends Controller


{
    /**
     * Case-insensitiver LIKE-Operator für den aktiven Treiber.
     *
     * PostgreSQL vergleicht bei LIKE Groß-/Kleinschreibung, MySQL und SQLite
     * nicht. Ohne ILIKE würde die Suche nach der Umstellung auf Postgres
     * stillschweigend strenger werden.
     *
     * Die Trigram-Indizes (gin_trgm_ops) greifen bei ILIKE ebenso wie bei LIKE.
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

        // Zugriff bedeutet: eigener Pond, Team-Pond oder ausdrücklicher
        // Collaborator-Eintrag. Dieselbe Regel wie in PondPolicy — hier über
        // den Scope, damit sie nicht ein weiteres Mal ausgeschrieben wird.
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

        // Seit der Zusammenführung gibt es nur noch eine Link-Tabelle. Die
        // Oberfläche unterscheidet weiterhin zwischen Download- und
        // Upload-Treffern, deshalb wird nach Fähigkeit aufgeteilt.
        //
        // Links verweisen auf Dateien des Ponds, deshalb genügt Lesezugriff
        // auf den Pond — wer ihn sehen darf, darf auch seine Links finden.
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
            'ponds'        => $ponds,
            'files'        => $files,
            'links'        => $links,
            'upload_links' => $uploadLinks,
            'users'        => $users,
        ]);        

    }
}