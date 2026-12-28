'use client';

import { useLayoutEffect, useRef } from 'react';

// The line or block behind the selected tab, which slides to the next one.
// Put it inside the row of tabs (position: relative). Once it's in place it sets
// data-sliding on the row, so the selected tab can drop its own marking.
const SlidingMark: React.FC<{ className: string }> = ({ className }) => {
    const markRef = useRef<HTMLSpanElement>(null);

    // Every render, as a tab's width also changes with its count
    useLayoutEffect(() => {
        const mark = markRef.current;
        const row = mark?.parentElement;
        if (!mark || !row) return;
        const place = () => {
            const tab = row.querySelector<HTMLElement>('[aria-selected="true"], [aria-checked="true"], [aria-current="page"]');
            // No width while the row is hidden, such as the phone tabs on a computer
            if (!tab?.offsetWidth) return;
            // Only slide from one tab to another, not into place on load
            mark.style.transitionDuration = mark.style.width ? '' : '0s';
            mark.style.left = `${tab.offsetLeft}px`;
            mark.style.width = `${tab.offsetWidth}px`;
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
            className={`pointer-events-none absolute transition-[left,width] duration-200 ease-[cubic-bezier(0.3,0.7,0.2,1)] motion-reduce:transition-none ${className}`}
        />
    );
};

export default SlidingMark;
