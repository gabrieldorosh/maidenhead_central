// Cleaning schedule (#62): a clean after every check-out, with the next
// check-in at that property so cleaners know how long they have. Pure logic,
// so it can be tested without a database.

// Placeholder pay per clean, to be confirmed with the client. Override with
// CLEANING_FEE_GBP once agreed.
export const PLACEHOLDER_CLEANING_FEE_GBP = 50;

export function getCleaningFee(env: Record<string, string | undefined> = process.env): {
    amount: number;
    isPlaceholder: boolean;
} {
    const raw = env.CLEANING_FEE_GBP?.trim();
    if (raw && /^\d+(\.\d{1,2})?$/.test(raw)) {
        return { amount: Number(raw), isPlaceholder: false };
    }
    return { amount: PLACEHOLDER_CLEANING_FEE_GBP, isPlaceholder: true };
}

const ukDay = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
});

// "YYYY-MM-DD" in UK time; works for browser local midnights and UTC midnights.
export function ukDateKey(date: Date): string {
    return ukDay.format(date);
}

export interface ScheduleReservation {
    listingId: string;
    startDate: Date;
    endDate: Date;
}

export interface Turnover {
    listingId: string;
    checkOut: string; // UK date of the clean (a check-out, or a refresh day)
    nextCheckIn: string | null; // UK date the next guests arrive, if booked
    sameDay: boolean; // next guests arrive the same day
    // Missing for the clean after a check-out. "refresh": a mid-stay clean
    // every 7 days while guests stay longer than a week.
    kind?: 'refresh';
}

export const REFRESH_EVERY_DAYS = 7;

/**
 * Cleans needed from `fromKey` to `toKey` (inclusive, UK dates), sorted by
 * date then listing. Reservations from any source count: website, imported
 * from Airbnb, or manual. Duplicate check-outs on the same day are merged.
 */
export function buildTurnovers(reservations: ScheduleReservation[], fromKey: string, toKey: string): Turnover[] {
    const byListing = new Map<string, { start: string; end: string }[]>();
    for (const r of reservations) {
        const list = byListing.get(r.listingId) ?? [];
        list.push({ start: ukDateKey(r.startDate), end: ukDateKey(r.endDate) });
        byListing.set(r.listingId, list);
    }

    const turnovers: Turnover[] = [];
    byListing.forEach((stays, listingId) => {
        const checkIns = stays.map((s) => s.start).sort();
        const checkOuts = Array.from(new Set(stays.map((s) => s.end))).sort();

        for (const checkOut of checkOuts) {
            if (checkOut < fromKey || checkOut > toKey) continue;
            const nextCheckIn = checkIns.find((start) => start >= checkOut) ?? null;
            turnovers.push({ listingId, checkOut, nextCheckIn, sameDay: nextCheckIn === checkOut });
        }

        // Refresh cleans during long stays: 7, 14, ... days after check-in, before check-out
        const refreshDays = new Set<string>();
        for (const stay of stays) {
            for (let day = addDaysToKey(stay.start, REFRESH_EVERY_DAYS); day < stay.end; day = addDaysToKey(day, REFRESH_EVERY_DAYS)) {
                if (day >= fromKey && day <= toKey) refreshDays.add(day);
            }
        }
        refreshDays.forEach((day) => {
            turnovers.push({ listingId, checkOut: day, nextCheckIn: null, sameDay: false, kind: 'refresh' });
        });
    });

    return turnovers.sort((a, b) => a.checkOut.localeCompare(b.checkOut) || a.listingId.localeCompare(b.listingId) || (a.kind ?? '').localeCompare(b.kind ?? ''));
}

export function addDaysToKey(dateKey: string, days: number): string {
    const date = new Date(`${dateKey}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}

// A stable string for comparing schedules between runs (#63), and for
// matching a clean to its allocated cleaner. Check-out cleans keep the old
// key, so schedules saved before refresh cleans existed still match.
export function turnoverKey(t: Pick<Turnover, 'listingId' | 'checkOut' | 'kind'>): string {
    return t.kind === 'refresh' ? `${t.listingId}|${t.checkOut}|refresh` : `${t.listingId}|${t.checkOut}`;
}

export interface ScheduleChanges {
    added: Turnover[];
    removed: Turnover[];
    changed: { before: Turnover; after: Turnover }[]; // same clean, next check-in moved
}

export function diffSchedules(before: Turnover[], after: Turnover[]): ScheduleChanges {
    const previous = new Map(before.map((t) => [turnoverKey(t), t]));
    const current = new Map(after.map((t) => [turnoverKey(t), t]));

    const added: Turnover[] = [];
    const changed: ScheduleChanges['changed'] = [];
    current.forEach((t, key) => {
        const old = previous.get(key);
        if (!old) added.push(t);
        else if (old.nextCheckIn !== t.nextCheckIn) changed.push({ before: old, after: t });
    });

    const removed: Turnover[] = [];
    previous.forEach((t, key) => {
        if (!current.has(key)) removed.push(t);
    });

    return { added, removed, changed };
}

export function hasChanges(changes: ScheduleChanges): boolean {
    return changes.added.length + changes.removed.length + changes.changed.length > 0;
}

// How far ahead cleaners are told about changes: far enough that a booking
// made months ahead is still announced when it's created.
export const NOTIFY_DAYS_AHEAD = 365;

/**
 * Changes since the cleaner was last told, ignoring cleans that have simply
 * moved into the past.
 */
export function scheduleChangesSince(before: Turnover[], after: Turnover[], todayKey: string): ScheduleChanges {
    return diffSchedules(
        before.filter((t) => t.checkOut >= todayKey),
        after.filter((t) => t.checkOut >= todayKey)
    );
}
