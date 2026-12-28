// Fades a list row out and closes the gap it leaves. Await it, then take the
// row out of the list.
export async function collapseRow(row: HTMLElement | null | undefined): Promise<void> {
    if (!row || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const style = getComputedStyle(row);
    const { height, paddingTop, paddingBottom, borderTopWidth, borderBottomWidth, marginTop, marginBottom } = style;

    // The space between this row and the next one goes too, or the one before when it's last
    const box = row.getBoundingClientRect();
    const next = row.nextElementSibling?.getBoundingClientRect();
    const before = row.previousElementSibling?.getBoundingClientRect();
    const below = next ? Math.max(0, next.top - box.bottom) : 0;
    const above = !next && before ? Math.max(0, box.top - before.bottom) : 0;

    row.style.overflow = 'hidden';
    // Flex rows won't go smaller than their content without this
    row.style.minHeight = '0';
    const closing = row.animate(
        [
            { height, paddingTop, paddingBottom, borderTopWidth, borderBottomWidth, marginTop, marginBottom, opacity: 1 },
            { opacity: 0, offset: 0.55 },
            {
                height: '0px', paddingTop: '0px', paddingBottom: '0px', borderTopWidth: '0px', borderBottomWidth: '0px', opacity: 0,
                marginTop: `${parseFloat(marginTop) - above}px`, marginBottom: `${parseFloat(marginBottom) - below}px`,
            },
        ],
        { duration: 320, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' },
    );
    // Rejects if the row goes away first, which is fine
    await closing.finished.catch(() => {});
}
