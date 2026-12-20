'use client';

import { useEffect } from 'react';

// Stops the page behind a dialog from scrolling. overflow: hidden alone isn't
// enough on iPhones, so the page is pinned in place and put back on close.
export function useScrollLock(locked: boolean) {
    useEffect(() => {
        if (!locked) return;
        const { body, documentElement } = document;
        const scrollY = window.scrollY;
        const previous = {
            position: body.style.position,
            top: body.style.top,
            width: body.style.width,
            overflow: body.style.overflow,
            htmlOverflow: documentElement.style.overflow,
        };
        body.style.position = 'fixed';
        body.style.top = `-${scrollY}px`;
        body.style.width = '100%';
        body.style.overflow = 'hidden';
        documentElement.style.overflow = 'hidden';
        return () => {
            body.style.position = previous.position;
            body.style.top = previous.top;
            body.style.width = previous.width;
            body.style.overflow = previous.overflow;
            documentElement.style.overflow = previous.htmlOverflow;
            window.scrollTo({ top: scrollY, behavior: 'instant' });
        };
    }, [locked]);
}
