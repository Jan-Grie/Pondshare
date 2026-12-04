/**
 * Dateien aus einem Drop-Event einsammeln — inklusive ganzer Ordner.
 *
 * Warum nicht die Standardimplementierung von react-dropzone?
 *
 * Die `DataTransferItem`-Objekte eines Drop-Events sind nur gültig, solange
 * der Event-Handler läuft. react-dropzone ruft `getFilesFromEvent` zwar auf,
 * durchläuft Verzeichnisse danach aber asynchron — bei verschachtelten
 * Ordnern sind die Einträge dann bereits ungültig und es kommt nichts an.
 * Still, ohne Fehler.
 *
 * Deshalb werden hier die `FileSystemEntry`-Objekte **synchron** eingesammelt,
 * bevor irgendetwas awaited wird. Die Einträge selbst bleiben danach gültig
 * und lassen sich in Ruhe durchlaufen.
 */

interface FsEntry {
    isFile: boolean;
    isDirectory: boolean;
    name: string;
    fullPath: string;
    file?: (cb: (f: File) => void, err: (e: unknown) => void) => void;
    createReader?: () => {
        readEntries: (
            cb: (entries: FsEntry[]) => void,
            err: (e: unknown) => void,
        ) => void;
    };
}

/** Setzt `path` auf der Datei, damit die aufrufende Seite den Ordner kennt. */
function withPath(file: File, path: string): File {
    try {
        Object.defineProperty(file, 'path', { value: path, writable: false });
    } catch {
        // Manche Browser erlauben das nicht — dann bleibt der Pfad leer und
        // die Datei landet in der Wurzel des Ponds.
    }
    return file;
}

function readFile(entry: FsEntry): Promise<File | null> {
    return new Promise((resolve) => {
        if (!entry.file) return resolve(null);
        entry.file(
            (f) => resolve(withPath(f, entry.fullPath)),
            () => resolve(null),
        );
    });
}

/**
 * Ein Verzeichnis vollständig auslesen.
 *
 * `readEntries` liefert pro Aufruf höchstens 100 Einträge — bei grösseren
 * Ordnern muss so lange nachgefordert werden, bis ein leeres Ergebnis kommt.
 * Das wird regelmässig übersehen und führt zu stillschweigend
 * abgeschnittenen Uploads.
 */
function readDirectory(entry: FsEntry): Promise<FsEntry[]> {
    return new Promise((resolve) => {
        if (!entry.createReader) return resolve([]);

        const reader = entry.createReader();
        const all: FsEntry[] = [];

        const readBatch = () => {
            reader.readEntries(
                (batch) => {
                    if (batch.length === 0) return resolve(all);
                    all.push(...batch);
                    readBatch();
                },
                () => resolve(all),
            );
        };

        readBatch();
    });
}

async function walk(entry: FsEntry, out: File[]): Promise<void> {
    if (entry.isFile) {
        const file = await readFile(entry);
        if (file) out.push(file);
        return;
    }

    if (entry.isDirectory) {
        for (const child of await readDirectory(entry)) {
            await walk(child, out);
        }
    }
}

export async function filesFromDropEvent(event: any): Promise<File[]> {
    const dt = event?.dataTransfer;

    // Kein Drop, sondern eine Auswahl über ein <input type="file">
    if (!dt) {
        return Array.from(event?.target?.files ?? []);
    }

    // SYNCHRON einsammeln — danach darf awaited werden.
    const entries: FsEntry[] = [];

    if (dt.items) {
        for (const item of Array.from(dt.items) as any[]) {
            if (typeof item.webkitGetAsEntry === 'function') {
                const entry = item.webkitGetAsEntry();
                if (entry) entries.push(entry);
            }
        }
    }

    // Browser ohne Entry-API: wenigstens die flachen Dateien übernehmen.
    if (entries.length === 0) {
        return Array.from(dt.files ?? []);
    }

    const files: File[] = [];
    for (const entry of entries) {
        await walk(entry, files);
    }

    return files;
}
