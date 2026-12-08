<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Socket\Raw\Factory as SocketFactory;
use Xenolope\Quahog\Client as QuahogClient;

final class ClamAVService
{
    private string $socket;

    private int $timeout;

    public function __construct()
    {
        $this->socket = config('clamav.socket', 'tcp://127.0.0.1:3310');
        $this->timeout = config('clamav.timeout', 30);
    }

    public function scan(string $filePath): array
    {
        if (! is_readable($filePath)) {
            throw new RuntimeException('File not readable');
        }

        $stream = fopen($filePath, 'rb');
        if ($stream === false) {
            throw new RuntimeException('Cannot open file');
        }

        try {
            $factory = new SocketFactory;

            // Works for tcp:// as well as unix://
            $socket = $factory->createClient($this->socket, 5);

            $client = new QuahogClient(
                $socket,
                $this->timeout,
                PHP_NORMAL_READ
            );

            $result = $client->scanResourceStream($stream);
        } finally {
            fclose($stream);
        }

        if ($result->isOk()) {
            return ['status' => 'clean', 'virus' => null];
        }

        if ($result->isFound()) {
            return ['status' => 'infected', 'virus' => $result->getReason()];
        }

        throw new RuntimeException('ClamAV scan error');
    }

    public function getSignatureInfo(): array
    {
        $factory = new SocketFactory;
        $socket = $factory->createClient($this->socket, 5);

        $client = new QuahogClient(
            $socket,
            $this->timeout,
            PHP_NORMAL_READ
        );

        $version = $client->version();
        // z. B.: "ClamAV 1.3.1/27001/Fri Aug 23 07:42:14 2024"

        if (! preg_match(
            '/ClamAV\s+(?<engine>[^\/]+)\/(?<sigver>\d+)\/(?<date>.+)$/',
            $version,
            $m
        )) {
            throw new RuntimeException('Unexpected ClamAV version format');
        }

        $signatureDate = new \DateTimeImmutable($m['date']);
        $now = new \DateTimeImmutable;

        return [
            'engine_version' => $m['engine'],
            'signature_version' => (int) $m['sigver'],
            'signature_date' => $signatureDate->format(DATE_ATOM),
            'signature_age_days' => $signatureDate->diff($now)->days,
            'raw' => $version,
        ];
    }

    /**
     * State of the signatures, from the cache.
     *
     * The background job fills the cache every six hours. Where no schedule
     * runs — an installation without `schedule:work` — it would stay empty
     * forever and the overview would only show dashes, so this method asks
     * for itself if need be.
     *
     * A failed attempt is remembered briefly: with clamd unreachable every
     * call runs into the connection timeout, and that should not happen on
     * every page view.
     */
    public static function cachedSignatureInfo(bool $erneuern = false): ?array
    {
        if (! config('clamav.enabled')) {
            return null;
        }

        if (! $erneuern) {
            $gespeichert = Cache::get('clamav.signature_info');

            if ($gespeichert !== null) {
                return $gespeichert;
            }

            if (Cache::get('clamav.signature_info.failed')) {
                return null;
            }
        }

        try {
            $info = app(self::class)->getSignatureInfo();
        } catch (\Throwable $e) {
            Log::warning('ClamAV signature lookup failed', [
                'exception' => $e->getMessage(),
            ]);

            Cache::put('clamav.signature_info.failed', true, now()->addMinutes(5));

            return null;
        }

        Cache::forget('clamav.signature_info.failed');
        Cache::put('clamav.signature_info', $info, now()->addHours(6));

        return $info;
    }
}
