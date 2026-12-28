import { RefObject, useEffect } from 'react';

const FADE = '2.25rem';

// Fades the edges of a row that scrolls sideways, only on a side with more to
// scroll to. Put borders and backgrounds on a parent, or they fade too.
// Pass `shown` when the row isn't always on the page, and `keepLeft` when
// its first column stays put on the left.
export function useEdgeFade(ref: RefObject<HTMLElement | null>, shown = true, keepLeft = false) {
    useEffect(() => {
        const row = ref.current;
        if (!shown || !row) return;
        const update = () => {
            const left = !keepLeft && row.scrollLeft > 1;
            const right = row.scrollLeft + row.clientWidth < row.scrollWidth - 1;
            const mask = left || right
                ? `linear-gradient(to right, ${left ? 'transparent' : '#000'}, #000 ${FADE}, #000 calc(100% - ${FADE}), ${right ? 'transparent' : '#000'})`
                : '';
            row.style.setProperty('-webkit-mask-image', mask);
            row.style.setProperty('mask-image', mask);
        };
        update();
        row.addEventListener('scroll', update, { passive: true });
        const resized = new ResizeObserver(update);
        resized.observe(row);
        return () => {
            row.removeEventListener('scroll', update);
            resized.disconnect();
        };
    }, [ref, shown, keepLeft]);
}
