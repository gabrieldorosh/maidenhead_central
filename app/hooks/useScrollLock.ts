'use client';

import { useEffect } from 'react';

// Stops the page behind a dialog from scrolling. overflow: hidden alone isn't
// enough on iPhones, so the page is pinned in place and put back on close.
// The body itself must not get overflow: hidden, or it clips to one screen
// at its shifted position and the page behind the dialog goes blank.
export function useScrollLock(locked: boolean) {
    useEffect(() => {
        if (!locked) return;
        const { body, documentElement } = document;
        const scrollY = window.scrollY;
        const previous = {
            position: body.style.position,
            top: body.style.top,
            width: body.style.width,
            htmlOverflow: documentElement.style.overflow,
        };
        body.style.position = 'fixed';
        body.style.top = `-${scrollY}px`;
        body.style.width = '100%';
        documentElement.style.overflow = 'hidden';
        return () => {
            body.style.position = previous.position;
            body.style.top = previous.top;
            body.style.width = previous.width;
            documentElement.style.overflow = previous.htmlOverflow;
            window.scrollTo({ top: scrollY, behavior: 'instant' });
        };
    }, [locked]);
}
