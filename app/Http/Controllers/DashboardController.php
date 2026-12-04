<?php 

namespace App\Http\Controllers;


use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Carbon;
use Inertia\Inertia;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

use App\Models\ActivityLog;
use App\Models\Link;
use App\Models\Pond;
use App\Models\PondDailyDownload;
use App\Models\File;
use App\Models\SystemSetting;


class DashboardController extends Controller
{
    /**
     * Display the dashboard view.
     */
    public function index()
    {
        $user = Auth::user();

        // Dieselbe Menge wie auf der Pond-Übersicht: eigene, Team- und
        // ausdrücklich geteilte Ponds. Vorher zählte das Dashboard nur die
        // eigenen und zeigte damit eine andere Zahl als die Liste daneben.
        $accessiblePonds = Pond::accessibleBy($user)
            ->withMax('files', 'created_at')
            ->get();

        $totalPonds = $accessiblePonds->count();

        $teamPondsCount = $accessiblePonds
            ->where('visibility', Pond::VISIBILITY_TEAM)
            ->count();

        $privatePondsCount = $totalPonds - $teamPondsCount;

        // "Zuletzt genutzt" heißt: zuletzt etwas hochgeladen — und wenn noch
        // nichts drin liegt, zuletzt am Pond selbst etwas geändert.
        $recentPonds = $accessiblePonds
            ->sortByDesc(fn ($pond) => max(
                $pond->files_max_created_at ? Carbon::parse($pond->files_max_created_at)->timestamp : 0,
                $pond->updated_at?->timestamp ?? 0,
            ))
            ->take(4)
            ->map(fn ($pond) => [
                'id'          => $pond->id,
                'name'        => $pond->name,
                'visibility'  => $pond->visibility,
                'files_count' => $pond->files()->count(),
                'size_bytes'  => $pond->activeFilesSize(),
                'last_used'   => ($pond->files_max_created_at && Carbon::parse($pond->files_max_created_at)->greaterThan($pond->updated_at))
                    ? Carbon::parse($pond->files_max_created_at)->toISOString()
                    : $pond->updated_at?->toISOString(),
            ])
            ->values();

        $totalFiles = File::where('user_id', $user->id)->count();

        //Get used Quota in Byts
        $usedBytes = $user->usedQuota();
        $maxBytes = $user->getQuotaBytes();

        $remainingBytes = $user->quotaRemaining();

        $usedPercentage = $user->quotaPercent();

        $warningTreshold = SystemSetting::quotaWarningThresholdPercent();
        $showWarning = $usedPercentage >= $warningTreshold;

        $userPondIds = Pond::where('user_id', $user->id)->pluck('id');

        // Bald ablaufende Links. Seit der Zusammenführung ist "Share-Link"
        // kein eigener Typ mehr — der Typ ergibt sich aus den Fähigkeiten.
        $expiringShareLinks = Link::whereHas('pond', function($query) use ($user){
                $query->where('user_id', $user->id);
            })
            ->whereNotNull('expires_at')
            ->whereBetween('expires_at', [Carbon::now(), Carbon::now()->addDays(7)])
            ->get()
            ->map(function($link){
                return [
                    'id' => $link->id,
                    'pondID' => $link->pond->id,
                    'pondName' => $link->pond->name,
                    'name' => $link->name,
                    'type' => $link->allowsBoth()
                        ? 'both'
                        : ($link->allowsDownload() ? 'share' : 'upload'),
                    'expires_at' => $link->expires_at,
                ];
            });

        // Gültige Freigabe-Links: alles, was heruntergeladen werden darf und
        // noch nicht abgelaufen ist. Die Kennzahlkarte zeigt diese Zahl, die
        // Pille darunter die davon bald ablaufenden.
        $activeShareLinksCount = Link::whereIn('pond_id', $userPondIds)
            ->where('can_download', true)
            ->where(function($q) {
                $q->whereNull('expires_at')
                  ->orWhere('expires_at', '>', Carbon::now());
            })
            ->count();

        $activeUploadLinksCount = Link::whereIn('pond_id', $userPondIds)
            ->where('can_upload', true)
            ->where(function($q) {
                $q->whereNull('expires_at')
                  ->orWhere('expires_at', '>', Carbon::now());
            })
            ->count();

        $expiringUploadLinksCount = Link::whereIn('pond_id', $userPondIds)
            ->where('can_upload', true)
            ->whereNotNull('expires_at')
            ->whereBetween('expires_at', [Carbon::now(), Carbon::now()->addDays(7)])
            ->count();

        return Inertia::render('dashboard/index', [
            'totalPonds' => $totalPonds,
            'teamPondsCount' => $teamPondsCount,
            'privatePondsCount' => $privatePondsCount,
            'recentPonds' => $recentPonds,
            'activeShareLinksCount' => $activeShareLinksCount,
            'totalFiles' => $totalFiles,
            'usedBytes' => $usedBytes,
            'maxBytes' => $maxBytes,
            'remainingBytes' => $remainingBytes,
            'expiringLinksCount'      => $expiringShareLinks->count(),
            'expiringLinks'           => $expiringShareLinks,
            'activeUploadLinksCount'  => $activeUploadLinksCount,
            'expiringUploadLinksCount' => $expiringUploadLinksCount,
            'recentActivities'        => ActivityLog::where('user_id', $user->id)
                ->orderByDesc('created_at')
                ->limit(10)
                ->get()
                ->map(fn ($a) => [
                    'type'        => $a->type,
                    'description' => $a->description,
                    'when'        => $a->created_at->toISOString(),
                    'metadata'    => $a->metadata,
                ])
                ->toArray(),
            'usedPercentage' => $usedPercentage,
            'showWarning' => $showWarning,
        ]);
    }

    public function usage(Request $request)
    {
        $user = Auth::user();

        $maxBytes = $user->getQuotaBytes();
        $usedBytes = $user->usedQuota();

        $ponds = Pond::where("user_id", $user->id)
            ->select("id", "name")
            ->get();

        $pondIds = $ponds->pluck("id")->all();
        $pondNames = $ponds->pluck("name")->all();

        // Zeitraum des Diagramms: 14 Tage, 30 Tage oder 12 Monate. Die
        // Oberfläche schaltet um, indem sie ?range= mitschickt.
        $range = in_array($request->query('range'), ['14', '30', '365'], true)
            ? (int) $request->query('range')
            : 14;

        $dayCount = $range;

        $dates = collect();
        for ($i = $dayCount - 1; $i >= 0; $i--){
            $dates->push(Carbon::now()->subDays($i)->format('Y-m-d'));
        }

        $startDate = Carbon::now()->subDays($dayCount - 1)->startOfDay();
        $endDate = Carbon::now()->endOfDay();

        $fileCount = File::whereIn("pond_id", $pondIds)->count();

        $downloadCount = Link::whereIn("pond_id", $pondIds)->sum("download_count");

        // Was im Papierkorb liegt, zählt weiter gegen den Speicher — die
        // Legende im Balken weist es deshalb getrennt aus.
        $binBytes = (int) File::whereIn("pond_id", $pondIds)
            ->onlyTrashed()
            ->sum("size");

        // Speicher je Pond, absteigend — die Liste neben dem Diagramm.
        $storageByPond = $ponds
            ->map(fn ($pond) => [
                'name'  => $pond->name,
                'bytes' => (int) File::where('pond_id', $pond->id)
                    ->whereNull('deleted_at')
                    ->sum('size'),
            ])
            ->sortByDesc('bytes')
            ->values();

        $averageFileSize = $fileCount > 0
            ? (int) round($usedBytes / $fileCount)
            : 0;

        $largestFileRecord = File::whereIn("pond_id", $pondIds)
            ->orderByDesc("size")
            ->first();

        $largestFile = $largestFileRecord 
            ? [
                "name" => $largestFileRecord->name . '.' . $largestFileRecord->extension,
                "size" => (int) $largestFileRecord->size,
            ]
            : [ "name" => null, "createdAt" => null];

        $lastUploadRecord = File::whereIn("pond_id", $pondIds)
            ->orderByDesc("created_at")
            ->first();
        
            $lastUpload = $lastUploadRecord
            ? [
                "name" => $lastUploadRecord->name . '.' . $lastUploadRecord->extension,
                "createdAt" => $lastUploadRecord->created_at,
            ]
            : [ "name" => null, "createdAt" => null];

        $topFileTypeRow = File::whereIn("pond_id", $pondIds)
                ->select("extension", DB::raw("COUNT(*) as aggregate"))
                ->groupBy("extension")
                ->orderByDesc("aggregate")
                ->first();

        $topFileTypeCount = $topFileTypeRow ? (int) $topFileTypeRow->aggregate : 0;
        $topFileType = $topFileTypeRow?->extension
            ? strtoupper($topFileTypeRow->extension)
            : null;

        $activeLinks = Link::whereIn("pond_id", $pondIds)
                ->where(function($q) {
                    $q->whereNull("expires_at")
                      ->orWhere("expires_at", ">", Carbon::now());  
                })
                ->count();
        
        $records = PondDailyDownload::whereIn("pond_id", $pondIds)
                ->whereBetween("date", [$startDate, $endDate])
                ->get()
                ->groupBy(function ($item) {
                    return $item->pond_id . "_" . Carbon::parse($item->date)->format('Y-m-d');
                });

        // Zwei Sichten auf dieselben Zahlen: je Pond für die Linien, in
        // Summe für die Balken, die das App-Design zeigt.
        $downloadChartData = [];
        $downloadsPerDay = [];
        $downloadsInRange = 0;

        foreach($dates as $date){
            $row = ["date" => $date];
            $sum = 0;

            foreach($ponds as $pond){
                $key = $pond->id . "_" . $date;
                // Vorher stand hier $record statt $records — die Abfrage lief,
                // das Diagramm blieb aber immer auf null stehen.
                $count = isset($records[$key])
                    ? (int) $records[$key]->first()->download_count
                    : 0;
                $row[$pond->name] = $count;
                $sum += $count;
            }

            $downloadChartData[] = $row;
            $downloadsPerDay[] = ["date" => $date, "count" => $sum];
            $downloadsInRange += $sum;
        }

        $usedPercentage = $user->quotaPercent();

        $warningTreshold = SystemSetting::quotaWarningThresholdPercent();
        $showWarning = $usedPercentage >= $warningTreshold;

        return Inertia::render("dashboard/usage", [
            "usedBytes" => $usedBytes,
            "maxBytes" => $maxBytes,
            "fileCount" => $fileCount,
            "downloadCount" => $downloadCount,
            "averageFileSize" => $averageFileSize,
            "largestFile" => $largestFile,
            "lastUpload" => $lastUpload,
            "topFileType" => $topFileType,
            "topFileTypeCount" => $topFileTypeCount,
            "activeLinks" => $activeLinks,
            "pondCount" => $ponds->count(),
            "binBytes" => $binBytes,
            "storageByPond" => $storageByPond,
            "downloadChartData" => $downloadChartData,
            "downloadsPerDay" => $downloadsPerDay,
            "downloadsInRange" => $downloadsInRange,
            "range" => (string) $range,
            "pondNames" => $pondNames,
            "dates" => $dates->all(),
            "showWarning" => $showWarning,
            "usedPercentage" => $usedPercentage,
        ]);
    }

}