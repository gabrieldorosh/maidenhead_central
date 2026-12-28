import { RefObject, useEffect, useRef } from 'react';

// Keeps the current tab in view in a row that scrolls sideways, gliding there
// once the row is on screen. `current` is whatever changes with the tab.
export function useGlideToTab(ref: RefObject<HTMLElement | null>, current: string) {
    const placedRowRef = useRef<HTMLElement>(null);
    useEffect(() => {
        const row = ref.current;
        const tab = row?.querySelector<HTMLElement>('[aria-current]');
        if (row && tab) {
            const glide = placedRowRef.current === row && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            row.scrollTo({ left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2, behavior: glide ? 'smooth' : 'auto' });
        }
        placedRowRef.current = row;
    }, [ref, current]);
}
