<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

/**
 * Compares the running version against the latest published release.
 */
class UpdateCheck
{
    private const CACHE_KEY = 'system.update_check';

    /**
     * @return array{state: string, installed: ?string, latest: ?string, url: ?string}
     */
    public function status(): array
    {
        $installed = $this->normalise(config('app.version'));
        $url = config('pondshare.update_check.releases_url');

        if (! config('pondshare.update_check.enabled')) {
            return $this->result('disabled', $installed, null, $url);
        }

        if ($installed === null) {
            return $this->result('unknown', $installed, null, $url);
        }

        $latest = $this->latestRelease();

        if ($latest === null) {
            return $this->result('unknown', $installed, null, $url);
        }

        return $this->result(
            version_compare($installed, $latest, '<') ? 'outdated' : 'current',
            $installed,
            $latest,
            $url,
        );
    }

    /**
     * Latest release tag, or null if it cannot be determined right now.
     *
     * A failed lookup is cached as well, with a shorter lifetime — an
     * installation without internet access should not reach out on every
     * page view.
     */
    private function latestRelease(): ?string
    {
        $cached = Cache::get(self::CACHE_KEY);

        if (is_array($cached)) {
            return $cached['latest'];
        }

        $latest = $this->fetchLatestRelease();

        Cache::put(
            self::CACHE_KEY,
            ['latest' => $latest],
            $latest === null ? now()->addMinutes(30) : now()->addHours(12),
        );

        return $latest;
    }

    /**
     * The release endpoint answers with 404 as long as a repository only
     * carries tags, so the tags are asked second.
     */
    private function fetchLatestRelease(): ?string
    {
        $release = $this->get(config('pondshare.update_check.api_url'));

        if (is_array($release) && isset($release['tag_name'])) {
            return $this->normalise($release['tag_name']);
        }

        $tags = $this->get(config('pondshare.update_check.tags_url'));

        if (! is_array($tags)) {
            return null;
        }

        $versions = array_filter(array_map(
            fn ($tag) => $this->normalise($tag['name'] ?? null),
            $tags
        ));

        if ($versions === []) {
            return null;
        }

        usort($versions, fn ($a, $b) => version_compare($a, $b));

        return end($versions);
    }

    private function get(?string $endpoint): ?array
    {
        if (! $endpoint) {
            return null;
        }

        try {
            $response = Http::timeout(5)
                ->withHeaders([
                    'Accept' => 'application/vnd.github+json',
                    'User-Agent' => 'Pondshare',
                ])
                ->get($endpoint);
        } catch (\Throwable) {
            return null;
        }

        return $response->successful() ? $response->json() : null;
    }

    /** Strips a leading "v" and rejects anything that is not a version. */
    private function normalise(mixed $version): ?string
    {
        $version = ltrim(trim((string) $version), 'vV');

        return preg_match('/^\d+(\.\d+)*/', $version) ? $version : null;
    }

    /**
     * @return array{state: string, installed: ?string, latest: ?string, url: ?string}
     */
    private function result(string $state, ?string $installed, ?string $latest, ?string $url): array
    {
        return [
            'state' => $state,
            'installed' => $installed,
            'latest' => $latest,
            'url' => $url,
        ];
    }
}
