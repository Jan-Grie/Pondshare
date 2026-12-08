/**
 * Collects the files from a drop event, whole folders included.
 *
 * Why not the default implementation of react-dropzone?
 *
 * The `DataTransferItem` objects of a drop event are only valid while the
 * event handler runs. react-dropzone does call `getFilesFromEvent`, but
 * walks directories asynchronously afterwards — with nested folders the
 * entries are already invalid by then and nothing arrives, silently.
 *
 * The `FileSystemEntry` objects are therefore collected **synchronously**
 * here, before anything is awaited. The entries themselves stay valid and
 * can be walked at leisure.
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

/** Sets `path` on the file so the caller knows the folder. */
function withPath(file: File, path: string): File {
    try {
        Object.defineProperty(file, 'path', { value: path, writable: false });
    } catch {
        // Some browsers do not allow this; the path then stays empty and
        // the file lands in the root of the pond.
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
 * Reads a directory completely.
 *
 * `readEntries` returns at most 100 entries per call, so larger folders
 * have to be requested again until an empty result comes back. Missing
 * that leads to silently truncated uploads.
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

    // Not a drop but a selection through an <input type="file">
    if (!dt) {
        return Array.from(event?.target?.files ?? []);
    }

    // Collect SYNCHRONOUSLY — awaiting is allowed afterwards.
    const entries: FsEntry[] = [];

    if (dt.items) {
        for (const item of Array.from(dt.items) as any[]) {
            if (typeof item.webkitGetAsEntry === 'function') {
                const entry = item.webkitGetAsEntry();
                if (entry) entries.push(entry);
            }
        }
    }

    // Browsers without the entry API: at least take the flat files.
    if (entries.length === 0) {
        return Array.from(dt.files ?? []);
    }

    const files: File[] = [];
    for (const entry of entries) {
        await walk(entry, files);
    }

    return files;
}
