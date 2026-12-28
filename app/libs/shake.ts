// A small shake, so a field that needs fixing is hard to miss
export function shake(field: HTMLElement | null) {
    if (!field || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    field.animate(
        [0, -7, 6, -4, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
        { duration: 360, easing: 'ease-in-out' }
    );
}
