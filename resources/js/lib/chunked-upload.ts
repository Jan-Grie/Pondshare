/**
 * Stückweiser Upload einer Datei.
 *
 * Die Datei wird in Stücke geschnitten und nacheinander übertragen. Bricht
 * die Verbindung ab, fragt der Client den Server, wie viel angekommen ist,
 * und setzt dort fort — statt von vorne zu beginnen.
 *
 * Der Server ist die maßgebliche Quelle für den Offset. Antwortet er mit
 * 409, hat der Client einen falschen Stand und übernimmt den genannten
 * Wert. Damit sind Wiederholungen unkritisch: Ein Stück, das angekommen
 * ist, aber dessen Bestätigung verloren ging, wird nicht doppelt
 * geschrieben.
 */

export interface ChunkedUploadEndpoints {
    /** Eröffnet die Sitzung, liefert Token und Stückgrösse. */
    begin: string;
    /** `{token}` wird ersetzt. */
    chunk: string;
    status: string;
    complete: string;
    abort: string;
}

export interface ChunkedUploadOptions {
    file: File;
    endpoints: ChunkedUploadEndpoints;
    /** Ordner innerhalb des Ponds. */
    relativePath?: string;
    onProgress?: (sent: number, total: number) => void;
    /** Wird bei jedem Wiederaufsetzen nach einem Fehler gerufen. */
    onRetry?: (attempt: number, offset: number) => void;
    /**
     * Alle Stuecke sind uebertragen, der Server setzt die Datei zusammen.
     *
     * Dieser Abschnitt kann bei grossen Dateien spuerbar dauern. Ohne eigene
     * Rueckmeldung stand der Balken auf 100 % und die Restzeit auf 00:00 —
     * es sah fertig aus, war es aber nicht, und wer dann wegnavigierte, bekam
     * zu Recht die Warnung vor dem laufenden Upload.
     */
    onFinalizing?: () => void;
    signal?: AbortSignal;
    /** Wie oft ein Stück wiederholt wird, bevor aufgegeben wird. */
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

/** Kurze, wachsende Pause zwischen Wiederholungen. */
const backoff = (attempt: number) =>
    new Promise((resolve) =>
        setTimeout(resolve, Math.min(1000 * 2 ** attempt, 8000)),
    );

/**
 * Wartet, bis der Browser wieder online meldet.
 *
 * Ein echter Netzausfall dauert länger als ein paar Wiederholungen mit
 * Backoff. Statt die Versuche zu verbrennen und aufzugeben, wird hier
 * schlicht gewartet — der Upload bleibt am Leben, der Nutzer sieht den
 * Stand und muss nichts neu beginnen.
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
 * Offset beim Server erfragen, hartnäckig.
 *
 * Darf nicht aufgeben, solange der Upload noch leben soll — scheitert diese
 * Abfrage, weiss der Client nicht mehr, wo er steht, und müsste von vorne
 * anfangen. Genau das soll die stückweise Übertragung ja verhindern.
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
    // 1. Sitzung eröffnen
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

    // 2. Stücke übertragen
    let attempt = 0;

    while (offset < file.size) {
        if (signal?.aborted) {
            // Serverseitig aufräumen, damit keine Teildatei zurückbleibt.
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

            // Netzfehler. Erst warten, bis der Browser wieder online ist —
            // ein Ausfall dauert typischerweise länger als der Backoff.
            if (++attempt > maxRetries) throw error;

            onRetry?.(attempt, offset);
            await backoff(attempt);

            // Danach den Serverstand holen. Diese Abfrage darf nicht
            // aufgeben, sonst wäre der ganze bisherige Upload verloren.
            offset = await fetchOffsetPersistently(
                endpoints,
                token,
                signal,
                onRetry,
                // Deutlich geduldiger als die Stück-Versuche: Hier geht es
                // nur darum, die Verbindung wiederzufinden.
                maxRetries * 10,
            );
            continue;
        }

        if (response.status === 409) {
            // Stand auseinandergelaufen — der Server nennt den richtigen Offset.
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

    // 3. Abschliessen — der Server fuegt die Stuecke zur Datei zusammen.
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
