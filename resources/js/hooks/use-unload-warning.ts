import { router } from '@inertiajs/react';
import * as React from 'react';

/**
 * Warns before leaving the page while something is still running.
 *
 * Covers both ways out: closing or reloading the tab (`beforeunload`) and
 * navigating inside the application, where Inertia only swaps the component
 * and `beforeunload` never fires.
 */
export function useUnloadWarning(active: boolean, message?: string): void {
    const activeRef = React.useRef(active);

    React.useEffect(() => {
        activeRef.current = active;
    }, [active]);

    React.useEffect(() => {
        if (!active) return;

        const handler = (event: BeforeUnloadEvent) => {
            event.preventDefault();

            // Browsers before Chrome/Edge 119 need a value that is not the
            // empty string; the text itself is never displayed.
            event.returnValue = true;
        };

        window.addEventListener('beforeunload', handler);

        return () => window.removeEventListener('beforeunload', handler);
    }, [active]);

    React.useEffect(() => {
        const stop = router.on('before', (event) => {
            if (!activeRef.current) return;

            // Partial reloads and other visits to the current page keep the
            // component mounted, so nothing is lost.
            const target = event.detail.visit.url;
            if (target && target.pathname === window.location.pathname) return;

            const confirmed = window.confirm(
                message ??
                    'An upload is still running. If you leave this page, it will be lost.',
            );

            if (!confirmed) {
                event.preventDefault();
            }
        });

        return () => stop();
    }, [message]);
}
