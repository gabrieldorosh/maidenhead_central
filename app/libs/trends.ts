// What's going up and down on the analytics page. Pure, so it can be tested on its own.

export interface CountRow {
    label: string;
    count: number;
    before?: number; // the same in the period before; missing when there's nothing to compare with
}

// Fewer than this is too few to call a trend: one more visitor isn't "up 100%"
const ENOUGH = 5;

/** Change since the period before, e.g. 0.25 for a quarter more. */
export function rowChange({ count, before }: CountRow): number | 'new' | null {
    if (before === undefined) return null;
    if (before === 0) return count >= ENOUGH ? 'new' : null;
    return before >= ENOUGH ? count / before - 1 : null;
}

/** Gives each row what it was before. A name that has dropped to nothing is kept, at 0. */
export function withBefore(rows: CountRow[], before: CountRow[] | null): CountRow[] {
    if (!before?.length) return rows;
    const earlier = new Map(before.map(({ label, count }) => [label, count]));
    const gone = before.filter(({ label, count }) => count >= ENOUGH && !rows.some((row) => row.label === label));
    return [
        ...rows.map((row) => ({ ...row, before: earlier.get(row.label) ?? 0 })),
        ...gone.map(({ label, count }) => ({ label, count: 0, before: count })),
    ];
}

/** Average of each day and the six before it. `lead` is the days just before the first, if known. */
export function weekAverage(values: number[], lead: number[] = []): number[] {
    const all = [...lead.slice(-6), ...values];
    const offset = all.length - values.length;
    return values.map((_, i) => {
        const days = all.slice(Math.max(0, i + offset - 6), i + offset + 1);
        return days.reduce((total, value) => total + value, 0) / days.length;
    });
}

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** 0 for Monday to 6 for Sunday */
export const weekdayOf = (key: string) => (new Date(`${key}T00:00:00Z`).getUTCDay() + 6) % 7;

/** Monday to Sunday, from one number per day of the week. */
export const weekdayRows = (counts: number[]): CountRow[] => WEEKDAYS.map((label, i) => ({ label, count: counts[i] }));

/** Average on each day of the week, to one decimal place. */
export function averageByWeekday(keys: string[], values: number[]): CountRow[] {
    const totals = Array(7).fill(0), days = Array(7).fill(0);
    keys.forEach((key, i) => { totals[weekdayOf(key)] += values[i]; days[weekdayOf(key)]++; });
    return weekdayRows(totals.map((total, i) => (days[i] ? Math.round((total / days[i]) * 10) / 10 : 0)));
}

/** The row that moved furthest, up or down, if any moved enough to mention. */
export function biggestMove(rows: CountRow[], direction: 1 | -1): CountRow | null {
    const moved = rows.filter(({ count, before }) => {
        if (before === undefined) return false;
        const difference = (count - before) * direction;
        return difference >= ENOUGH && difference >= before * 0.2;
    });
    return moved.sort((a, b) => Math.abs(b.count - b.before!) - Math.abs(a.count - a.before!))[0] ?? null;
}
