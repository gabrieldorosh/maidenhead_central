'use client';

import { useLayoutEffect, useRef } from 'react';

const SELECTED = '[aria-selected="true"], [aria-checked="true"], [aria-current="page"], [aria-current="true"]';

// The line or block behind the selected tab, which slides to the next one.
// Put it inside the row of tabs (position: relative). Once it's in place it sets
// data-sliding on the row, so the selected tab can drop its own marking.
// Pass `updown` when the tabs aren't all in one line: it then takes the tab's
// top and height too, not only its left and width.
const SlidingMark: React.FC<{ className: string; updown?: boolean }> = ({ className, updown }) => {
    const markRef = useRef<HTMLSpanElement>(null);

    // Every render, as a tab's width also changes with its count
    useLayoutEffect(() => {
        const mark = markRef.current;
        const row = mark?.parentElement;
        if (!mark || !row) return;
        const place = () => {
            const tab = row.querySelector<HTMLElement>(SELECTED);
            // No width while the row is hidden, such as the phone tabs on a computer
            if (!tab?.offsetWidth) return;
            // Only slide from one tab to another, not into place on load
            mark.style.transitionDuration = mark.style.width ? '' : '0s';
            mark.style.left = `${tab.offsetLeft}px`;
            mark.style.width = `${tab.offsetWidth}px`;
            if (updown) {
                mark.style.top = `${tab.offsetTop}px`;
                mark.style.height = `${tab.offsetHeight}px`;
            }
            row.dataset.sliding = '';
        };
        place();
        const resized = new ResizeObserver(place);
        resized.observe(row);
        // The tabs too, as their widths change when the font arrives
        for (const child of row.children) if (child !== mark) resized.observe(child);
        return () => resized.disconnect();
    });

    return (
        <span
            ref={markRef}
            aria-hidden="true"
            className={`pointer-events-none absolute transition-[left,top,width,height] duration-200 ease-[cubic-bezier(0.3,0.7,0.2,1)] motion-reduce:transition-none ${className}`}
        />
    );
};

export default SlidingMark;
