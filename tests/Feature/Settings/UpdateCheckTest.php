<?php

use App\Services\UpdateCheck;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

function pruefung(): array
{
    return app(UpdateCheck::class)->status();
}

beforeEach(function () {
    Cache::flush();

    config([
        'app.version' => '1.0.0',
        'pondshare.update_check.enabled' => true,
        'pondshare.update_check.api_url' => 'https://api.example.com/releases/latest',
        'pondshare.update_check.tags_url' => 'https://api.example.com/tags',
        'pondshare.update_check.releases_url' => 'https://example.com/releases',
    ]);
});

test('the running version is reported as current', function () {
    Http::fake([
        'api.example.com/releases/latest' => Http::response(['tag_name' => 'v1.0.0']),
    ]);

    expect(pruefung())->toMatchArray([
        'state' => 'current',
        'installed' => '1.0.0',
        'latest' => '1.0.0',
    ]);
});

test('a newer release makes the installation outdated', function () {
    Http::fake([
        'api.example.com/releases/latest' => Http::response(['tag_name' => 'v1.2.0']),
    ]);

    expect(pruefung())->toMatchArray([
        'state' => 'outdated',
        'latest' => '1.2.0',
    ]);
});

test('tags answer when the repository has no releases', function () {
    Http::fake([
        'api.example.com/releases/latest' => Http::response([], 404),
        'api.example.com/tags' => Http::response([
            ['name' => 'v0.9.0'],
            ['name' => 'v1.3.0'],
            ['name' => 'v1.10.0'],
        ]),
    ]);

    expect(pruefung())->toMatchArray([
        'state' => 'outdated',
        'latest' => '1.10.0',
    ]);
});

test('an unreachable repository leaves the state unknown', function () {
    Http::fake(fn () => throw new \RuntimeException('no route to host'));

    expect(pruefung()['state'])->toBe('unknown');
});

test('a failed lookup is not repeated on every call', function () {
    Http::fake(['*' => Http::response([], 500)]);

    pruefung();
    pruefung();

    // Once for the release, once for the tags — the second call answers
    // from the cache.
    Http::assertSentCount(2);
});

test('nothing is sent when the check is disabled', function () {
    config(['pondshare.update_check.enabled' => false]);
    Http::fake();

    expect(pruefung()['state'])->toBe('disabled');

    Http::assertNothingSent();
});

test('an installation without a version number is left alone', function () {
    config(['app.version' => null]);
    Http::fake();

    expect(pruefung()['state'])->toBe('unknown');

    Http::assertNothingSent();
});
