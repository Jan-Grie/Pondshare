<?php

namespace App\Http\Controllers;

use App\Models\Link;
use App\Models\Pond;
use App\Models\SystemSetting;
use App\Models\UploadSession;
use App\Services\ChunkedUploadService;
use App\Services\OffsetMismatch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

/**
 * Stückweiser Upload — für angemeldete Nutzer und für öffentliche Links.
 *
 * Beide Wege teilen sich dieselben Endpunkte für Stück, Status und
 * Abschluss; sie unterscheiden sich nur darin, wie die Sitzung eröffnet
 * und wer dabei geprüft wird.
 *
 * Eine laufende Sitzung ist allein über ihren Token ansprechbar. Der ist
 * 48 Zeichen lang und zufällig — wer ihn nicht hat, kann nicht in eine
 * fremde Übertragung schreiben.
 */
class ChunkedUploadController extends Controller
{
    public function __construct(private readonly ChunkedUploadService $uploads)
    {
    }

    // ------------------------------------------------------------------
    // Eröffnen
    // ------------------------------------------------------------------

    /** Interner Upload in einen Pond. */
    public function beginForPond(Request $request, Pond $pond): JsonResponse
    {
        $this->authorize('uploadFiles', $pond);

        $meta = $this->validateMeta($request);

        return $this->begin(
            fn() => $this->uploads->begin($pond, $meta, userId: $request->user()->id)
        );
    }

    /** Externer Upload über einen Link. */
    public function beginForLink(Request $request, string $token): JsonResponse
    {
        $link = Link::where('token', $token)->firstOrFail();

        abort_unless($link->allowsUpload(), 403, 'Unauthorized');
        abort_if($link->isExpired(), 403, 'Unauthorized');

        if ($link->isPasswordProtected()
            && $request->session()->get($link->sessionUnlockKey(), false) !== true) {
            abort(401, 'Unauthorized');
        }

        $meta = $this->validateMeta($request);

        return $this->begin(fn() => $this->uploads->begin(
            $link->pond,
            $meta,
            linkId: $link->id,
            uploadedBy: $request->session()->get($link->sessionUploaderKey()),
        ));
    }

    private function begin(callable $factory): JsonResponse
    {
        try {
            $session = $factory();
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json([
            'token'      => $session->token,
            'offset'     => 0,
            'chunk_size' => SystemSetting::uploadChunkBytes(),
        ], 201);
    }

    private function validateMeta(Request $request): array
    {
        return $request->validate([
            'filename'      => ['required', 'string', 'max:255'],
            'size'          => ['required', 'integer', 'min:1'],
            'mime_type'     => ['nullable', 'string', 'max:255'],
            'relative_path' => ['nullable', 'string', 'max:1024'],
        ]);
    }

    // ------------------------------------------------------------------
    // Übertragen
    // ------------------------------------------------------------------

    public function chunk(Request $request, string $token): JsonResponse
    {
        $session = $this->findSession($request, $token);

        $data = $request->validate([
            'offset' => ['required', 'integer', 'min:0'],
            'chunk'  => ['required', 'file'],
        ]);

        try {
            $offset = $this->uploads->append($session, $request->file('chunk'), (int) $data['offset']);
        } catch (OffsetMismatch $e) {
            // 409: Der Client setzt neu auf. Kein Fehlerfall für den Nutzer.
            return response()->json([
                'message' => 'Offset mismatch',
                'offset'  => $e->expectedOffset,
            ], 409);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json([
            'offset'   => $offset,
            'complete' => $session->fresh()->isComplete(),
        ]);
    }

    /**
     * Wie viel ist angekommen?
     *
     * Der Client fragt das nach einem Abbruch, bevor er fortsetzt.
     */
    public function status(Request $request, string $token): JsonResponse
    {
        $session = $this->findSession($request, $token);

        return response()->json([
            'offset'   => $session->partSize(),
            'expected' => $session->expected_size,
            'status'   => $session->status,
        ]);
    }

    public function complete(Request $request, string $token): JsonResponse
    {
        $session = $this->findSession($request, $token);

        try {
            $file = $this->uploads->finish($session);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json([
            'success' => true,
            'file'    => [
                'id'            => $file->id,
                'name'          => $file->name . '.' . $file->extension,
                'relative_path' => $file->relative_path,
                'size'          => $file->size,
                'scan_status'   => $file->scan_status,
            ],
        ]);
    }

    public function abort(Request $request, string $token): JsonResponse
    {
        $session = $this->findSession($request, $token);
        $session->discard();

        return response()->json(['success' => true]);
    }

    // ------------------------------------------------------------------
    // Intern
    // ------------------------------------------------------------------

    /**
     * Sitzung laden und prüfen, dass der Aufrufer sie eröffnet hat.
     *
     * Der Token allein genügt nicht: Eine interne Sitzung gehört ihrem
     * Nutzer, eine externe dem Link, dessen Passwort in dieser Sitzung
     * eingelöst wurde. Sonst könnte ein abgefangener Token von jedem
     * weiterbenutzt werden.
     */
    private function findSession(Request $request, string $token): UploadSession
    {
        $session = UploadSession::where('token', $token)->firstOrFail();

        if ($session->user_id !== null) {
            abort_unless(
                $request->user() !== null && $request->user()->id === $session->user_id,
                403,
                'Unauthorized'
            );

            return $session;
        }

        $link = $session->link;
        abort_if($link === null, 403, 'Unauthorized');

        if ($link->isPasswordProtected()
            && $request->session()->get($link->sessionUnlockKey(), false) !== true) {
            abort(403, 'Unauthorized');
        }

        return $session;
    }
}
