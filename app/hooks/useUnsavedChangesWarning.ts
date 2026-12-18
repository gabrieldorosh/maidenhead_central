'use client';

import { useEffect } from 'react';

export const UNSAVED_CHANGES_MESSAGE = 'You have unsaved changes. Leave this page without saving?';

// True when following this link would take the user off the current page.
// Same-page anchors (#section), new tabs, downloads and modified clicks are left alone.
export function leavesPage(href: string | null, current: string, opts: { target?: string | null; download?: boolean; modified?: boolean } = {}): boolean {
    if (!href || opts.modified || opts.download) return false;
    if (opts.target && opts.target !== '_self') return false;
    let next: URL;
    let here: URL;
    try {
        here = new URL(current);
        next = new URL(href, here);
    } catch {
        return false;
    }
    if (next.protocol !== 'http:' && next.protocol !== 'https:') return false;
    return next.origin !== here.origin || next.pathname !== here.pathname || next.search !== here.search;
}

// Warns before the user leaves with unsaved form changes: on reload/close (browser
// prompt) and on any link click, including the navbar (confirm dialog).
export function useUnsavedChangesWarning(isDirty: boolean, message = UNSAVED_CHANGES_MESSAGE) {
    useEffect(() => {
        if (!isDirty) return;

        const onBeforeUnload = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            event.returnValue = '';
        };

        const onClick = (event: MouseEvent) => {
            if (event.defaultPrevented || event.button !== 0) return;
            const anchor = (event.target as Element | null)?.closest?.('a');
            if (!anchor) return;
            const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
            if (!leavesPage(anchor.getAttribute('href'), window.location.href, {
                target: anchor.getAttribute('target'),
                download: anchor.hasAttribute('download'),
                modified,
            })) return;
            if (!window.confirm(message)) {
                event.preventDefault();
                event.stopPropagation();
            }
        };

        window.addEventListener('beforeunload', onBeforeUnload);
        // Capture phase, so this runs before Next's Link handler starts navigating
        document.addEventListener('click', onClick, true);
        return () => {
            window.removeEventListener('beforeunload', onBeforeUnload);
            document.removeEventListener('click', onClick, true);
        };
    }, [isDirty, message]);
}
