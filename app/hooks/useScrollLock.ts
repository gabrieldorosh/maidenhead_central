'use client';

import { useEffect } from 'react';

// Stops the page behind a popup from scrolling. Only the root element is
// locked: pinning the body with position: fixed made iPhones show white
// bands above and below the page while the popup was open.
export function useScrollLock(locked: boolean) {
    useEffect(() => {
        if (!locked) return;
        const html = document.documentElement;
        const previous = { overflow: html.style.overflow, overscroll: html.style.overscrollBehavior };
        html.style.overflow = 'hidden';
        html.style.overscrollBehavior = 'none';
        return () => {
            html.style.overflow = previous.overflow;
            html.style.overscrollBehavior = previous.overscroll;
        };
    }, [locked]);
}
