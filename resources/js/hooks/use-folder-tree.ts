import * as React from 'react';

/**
 * Das Minimum, das eine Datei mitbringen muss, um im Ordnerbaum
 * einsortiert zu werden.
 */
export interface FolderAwareFile {
    id: number;
    /** Ordner innerhalb des Ponds, leer = direkt in der Wurzel. */
    folder?: string;
}

export interface Subfolder {
    name: string;
    /** Anzahl Dateien darin, inklusive aller Unterordner. */
    count: number;
}

/** Kein führender oder abschliessender Schrägstrich. */
export function normalizeFolder(file: FolderAwareFile): string {
    return (file.folder ?? '').replace(/^\/+|\/+$/g, '');
}

/**
 * Leitet aus der flachen Dateiliste die Sicht auf einen Ordner ab.
 *
 * Die Dateien tragen ihren Pfad als String (`relative_path`), es gibt keine
 * Ordner-Entitäten. Was ein "Ordner" ist, ergibt sich hier zur Laufzeit —
 * deshalb liegt diese Ableitung an einer Stelle und nicht zweimal in der
 * internen und der öffentlichen Ansicht.
 */
export function useFolderTree<T extends FolderAwareFile>(
    files: T[],
    path: string,
) {
    const prefix = path === '' ? '' : path + '/';

    /** Unterordner direkt unter dem aktuellen Pfad. */
    const subfolders = React.useMemo<Subfolder[]>(() => {
        const counts = new Map<string, number>();

        for (const file of files) {
            const folder = normalizeFolder(file);
            if (path !== '' && !folder.startsWith(prefix)) continue;
            if (path === '' && folder === '') continue;

            const rest = path === '' ? folder : folder.slice(prefix.length);
            if (rest === '') continue;

            const head = rest.split('/')[0];
            counts.set(head, (counts.get(head) ?? 0) + 1);
        }

        return [...counts.entries()]
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }, [files, path, prefix]);

    /** Dateien, die direkt in diesem Ordner liegen. */
    const filesHere = React.useMemo(
        () => files.filter((f) => normalizeFolder(f) === path),
        [files, path],
    );

    /** Alle Dateien unterhalb des Pfades, inklusive Unterordner. */
    const filesBelow = React.useMemo(
        () =>
            files.filter((f) => {
                const folder = normalizeFolder(f);
                return (
                    path === '' || folder === path || folder.startsWith(prefix)
                );
            }),
        [files, path, prefix],
    );

    /** Übergeordneter Ordner, oder null in der Wurzel. */
    const parentPath = React.useMemo(() => {
        if (path === '') return null;
        const parts = path.split('/');
        parts.pop();
        return parts.join('/');
    }, [path]);

    const crumbs = path === '' ? [] : path.split('/');

    return { prefix, subfolders, filesHere, filesBelow, parentPath, crumbs };
}

/**
 * Setzt den Pfad zurück, wenn der geöffnete Ordner verschwindet — etwa
 * nachdem die letzte Datei darin gelöscht wurde.
 */
export function useResetMissingPath<T extends FolderAwareFile>(
    files: T[],
    path: string,
    setPath: (p: string) => void,
) {
    React.useEffect(() => {
        if (path === '') return;

        const stillExists = files.some((f) => {
            const folder = normalizeFolder(f);
            return folder === path || folder.startsWith(path + '/');
        });

        if (!stillExists) setPath('');
    }, [files, path, setPath]);
}
