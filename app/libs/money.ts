// Money is stored in pounds with up to two decimal places (pence), e.g. 493.2.
// Round after every calculation so floating point never leaks into totals.

// Half a penny rounds up. 2.135 is held as 2.13499999..., so the pence are
// tidied to 6 decimal places first or some totals come out a penny short.
export function roundMoney(value: number): number {
    return Math.round(Number((value * 100).toFixed(6))) / 100;
}

// "£150", "£493.20", "£1,426.61": pence only when there are some
export function formatPounds(value: number): string {
    const rounded = roundMoney(value);
    const pence = !Number.isInteger(rounded);
    return `£${rounded.toLocaleString('en-GB', { minimumFractionDigits: pence ? 2 : 0, maximumFractionDigits: 2 })}`;
}

// Reads a price typed by a host ("493.20", 493.2, "£1,200"). Returns null if it
// isn't a non-negative amount with at most two decimal places.
export function parseMoney(value: unknown): number | null {
    let text: string;
    if (typeof value === 'number') text = String(value);
    else if (typeof value === 'string') text = value.trim().replace(/^£/, '').replace(/,/g, '');
    else return null;
    if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
    return roundMoney(Number(text));
}
