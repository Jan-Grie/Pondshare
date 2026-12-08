/**
 * Chunked upload of a file.
 *
 * The file is cut into chunks and transferred one after another. If the
 * connection breaks, the client asks the server how much arrived and
 * continues there instead of starting over.
 *
 * The server is the authority on the offset. When it answers with 409 the
 * client is out of sync and takes over the value it names, which makes
 * retries harmless: a chunk that arrived but whose confirmation was lost is
 * not written twice.
 */

export interface ChunkedUploadEndpoints {
    /** Opens the session, returns token and chunk size. */
    begin: string;
    /** `{token}` is replaced. */
    chunk: string;
    status: string;
    complete: string;
    abort: string;
}

export interface ChunkedUploadOptions {
    file: File;
    endpoints: ChunkedUploadEndpoints;
    /** Folder inside the pond. */
    relativePath?: string;
    onProgress?: (sent: number, total: number) => void;
    /** Called on every resume after an error. */
    onRetry?: (attempt: number, offset: number) => void;
    /**
     * All chunks are transferred, the server is assembling the file.
     *
     * With large files this can take a noticeable while. Without feedback
     * of its own the bar would sit at 100 % and the remaining time at
     * 00:00 and look finished although it is not.
     */
    onFinalizing?: () => void;
    signal?: AbortSignal;
    /** How often a chunk is retried before giving up. */
    maxRetries?: number;
}

export interface UploadedFileInfo {
    id: number;
    name: string;
    relative_path: string | null;
    size: number;
    scan_status: string;
}

function csrfToken(): string {
    const meta = document.querySelector<HTMLMetaElement>(
        'meta[name="csrf-token"]',
    )?.content;
    if (meta) return meta;

    const cookie = document.cookie.match(/XSRF-TOKEN=([^;]+)/)?.[1];
    return cookie ? decodeURIComponent(cookie) : '';
}

async function postJson(url: string, body: unknown, signal?: AbortSignal) {
    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-XSRF-TOKEN': csrfToken(),
        },
        body: JSON.stringify(body),
        signal,
    });

    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, status: response.status, data };
}

const fill = (template: string, token: string) =>
    template.replace('{token}', token);

/** Short, growing pause between retries. */
const backoff = (attempt: number) =>
    new Promise((resolve) =>
        setTimeout(resolve, Math.min(1000 * 2 ** attempt, 8000)),
    );

/**
 * Waits until the browser reports being online again.
 *
 * A real network outage lasts longer than a few retries with backoff.
 * Instead of burning the attempts and giving up, this simply waits: the
 * upload stays alive and nothing has to be started again.
 */
function waitForOnline(signal?: AbortSignal): Promise<void> {
    if (navigator.onLine) return Promise.resolve();

    return new Promise((resolve, reject) => {
        const done = () => {
            window.removeEventListener('online', done);
            signal?.removeEventListener('abort', onAbort);
            resolve();
        };
        const onAbort = () => {
            window.removeEventListener('online', done);
            reject(new DOMException('Aborted', 'AbortError'));
        };

        window.addEventListener('online', done);
        signal?.addEventListener('abort', onAbort);
    });
}

/**
 * Asks the server for the offset, persistently.
 *
 * This must not give up while the upload is supposed to live on — without
 * an answer the client no longer knows where it stands and would have to
 * start over, which is exactly what chunked transfer avoids.
 */
async function fetchOffsetPersistently(
    endpoints: ChunkedUploadEndpoints,
    token: string,
    signal: AbortSignal | undefined,
    onRetry: ((attempt: number, offset: number) => void) | undefined,
    maxAttempts: number,
): Promise<number> {
    for (let attempt = 1; ; attempt++) {
        if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

        try {
            await waitForOnline(signal);
            return await fetchOffset(endpoints, token, signal);
        } catch (error: any) {
            if (error?.name === 'AbortError') throw error;
            if (attempt >= maxAttempts) throw error;

            onRetry?.(attempt, -1);
            await backoff(attempt);
        }
    }
}

export async function uploadFileInChunks({
    file,
    endpoints,
    relativePath,
    onProgress,
    onRetry,
    onFinalizing,
    signal,
    maxRetries = 10,
}: ChunkedUploadOptions): Promise<UploadedFileInfo> {
    // 1. Open the session
    const begun = await postJson(
        endpoints.begin,
        {
            filename: file.name,
            size: file.size,
            mime_type: file.type || null,
            relative_path: relativePath || null,
        },
        signal,
    );

    if (!begun.ok) {
        throw new Error(
            begun.data?.message ??
                `Upload konnte nicht gestartet werden (${begun.status})`,
        );
    }

    const token: string = begun.data.token;
    const chunkSize: number = begun.data.chunk_size;
    let offset: number = begun.data.offset ?? 0;

    // 2. Transfer the chunks
    let attempt = 0;

    while (offset < file.size) {
        if (signal?.aborted) {
            // Clean up on the server so no part file is left behind.
            void fetch(fill(endpoints.abort, token), {
                method: 'DELETE',
                headers: {
                    'X-XSRF-TOKEN': csrfToken(),
                    Accept: 'application/json',
                },
                keepalive: true,
            });
            throw new DOMException('Aborted', 'AbortError');
        }

        const slice = file.slice(
            offset,
            Math.min(offset + chunkSize, file.size),
        );

        const form = new FormData();
        form.append('offset', String(offset));
        form.append('chunk', slice);

        let response: Response;
        try {
            response = await fetch(fill(endpoints.chunk, token), {
                method: 'POST',
                headers: {
                    'X-XSRF-TOKEN': csrfToken(),
                    Accept: 'application/json',
                },
                body: form,
                signal,
            });
        } catch (error: any) {
            if (signal?.aborted || error?.name === 'AbortError') throw error;

            // Network error. Wait for the browser to be online again
            // first — an outage usually lasts longer than the backoff.
            if (++attempt > maxRetries) throw error;

            onRetry?.(attempt, offset);
            await backoff(attempt);

            // Then fetch the server's offset. That request must not give
            // up, or the whole upload so far would be lost.
            offset = await fetchOffsetPersistently(
                endpoints,
                token,
                signal,
                onRetry,
                // Far more patient than the chunk attempts: this is only
                // about finding the connection again.
                maxRetries * 10,
            );
            continue;
        }

        if (response.status === 409) {
            // Out of sync — the server names the correct offset.
            const data = await response.json().catch(() => ({}));
            offset =
                data.offset ??
                (await fetchOffsetPersistently(
                    endpoints,
                    token,
                    signal,
                    onRetry,
                    maxRetries * 10,
                ));
            onRetry?.(++attempt, offset);
            continue;
        }

        if (!response.ok) {
            const data = await response.json().catch(() => ({}));
            throw new Error(
                data?.message ?? `Upload fehlgeschlagen (${response.status})`,
            );
        }

        const data = await response.json();
        offset = data.offset;
        attempt = 0;

        onProgress?.(offset, file.size);
    }

    // 3. Finish — the server assembles the chunks into the file.
    onFinalizing?.();

    const finished = await postJson(
        fill(endpoints.complete, token),
        {},
        signal,
    );

    if (!finished.ok) {
        throw new Error(
            finished.data?.message ??
                `Abschluss fehlgeschlagen (${finished.status})`,
        );
    }

    return finished.data.file as UploadedFileInfo;
}

async function fetchOffset(
    endpoints: ChunkedUploadEndpoints,
    token: string,
    signal?: AbortSignal,
): Promise<number> {
    const response = await fetch(fill(endpoints.status, token), {
        headers: { Accept: 'application/json' },
        signal,
    });

    if (!response.ok) {
        throw new Error(
            `Status konnte nicht ermittelt werden (${response.status})`,
        );
    }

    const data = await response.json();
    return data.offset ?? 0;
}
