import * as React from 'react';

/**
 * The minimum a file has to carry to be sorted into the folder tree.
 */
export interface FolderAwareFile {
    id: number;
    /** Folder inside the pond; empty means the root. */
    folder?: string;
}

export interface Subfolder {
    name: string;
    /** Number of files in it, subfolders included. */
    count: number;
}

/** No leading or trailing slash. */
export function normalizeFolder(file: FolderAwareFile): string {
    return (file.folder ?? '').replace(/^\/+|\/+$/g, '');
}

/**
 * Derives the view on one folder from the flat file list.
 *
 * The files carry their path as a string (`relative_path`); there are no
 * folder entities. What a "folder" is follows at runtime, which is why
 * this derivation lives in one place instead of twice in the internal and
 * the public view.
 */
export function useFolderTree<T extends FolderAwareFile>(
    files: T[],
    path: string,
) {
    const prefix = path === '' ? '' : path + '/';

    /** Subfolders directly below the current path. */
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

    /** Files that sit directly in this folder. */
    const filesHere = React.useMemo(
        () => files.filter((f) => normalizeFolder(f) === path),
        [files, path],
    );

    /** Every file below the path, subfolders included. */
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

    /** Parent folder, or null in the root. */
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
 * Resets the path when the open folder disappears — for instance after
 * the last file in it was deleted.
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
