import { RefObject, useEffect } from 'react';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Keeps Tab and Shift+Tab inside an open popup instead of on the page behind it. */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, open: boolean) {
    useEffect(() => {
        if (!open) return;
        const onKeyDown = (event: KeyboardEvent) => {
            const box = ref.current;
            if (event.key !== 'Tab' || !box) return;
            const stops = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)]
                .filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0);
            if (stops.length === 0) return event.preventDefault();

            const current = document.activeElement;
            const first = stops[0];
            const last = stops[stops.length - 1];
            // Focus is lost to the page when the button just pressed goes away
            const outside = !box.contains(current);
            if (event.shiftKey ? outside || current === first || current === box : outside || current === last) {
                event.preventDefault();
                (event.shiftKey ? last : first).focus();
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [ref, open]);
}
