import type { CalendarResponse } from 'node-ical';

// Pure logic for calendar sync: turning parsed iCal events into reservation
// dates, and working out what to create, update and delete. Kept free of
// Prisma and network calls so it can be tested on its own.

const LISTING_TIME_ZONE = 'Europe/London';
const DAY_MS = 24 * 60 * 60 * 1000;

export interface FeedEvent {
    uid: string;
    startDate: Date;
    endDate: Date;
}

export interface ExistingSyncedReservation {
    id: string;
    icalUid: string | null;
    startDate: Date;
    endDate: Date;
}

export interface SyncPlan {
    create: FeedEvent[];
    update: { id: string; event: FeedEvent }[];
    delete: string[];
}

type IcalDate = Date & { dateOnly?: boolean; tz?: string };

// Midnight UTC on the given calendar day.
function utcDay(year: number, monthIndex: number, day: number): Date {
    return new Date(Date.UTC(year, monthIndex, day));
}

// Reservations are stored as midnight UTC on the calendar day, so the same
// booking always gets the same value whatever time zone the server runs in.
export function toReservationDate(value: IcalDate): Date {
    if (value.dateOnly) {
        // node-ical builds all-day dates (Airbnb's format) at local midnight
        // of the machine it runs on, so read them back in local time.
        return utcDay(value.getFullYear(), value.getMonth(), value.getDate());
    }

    // Timed events: use the calendar day at the property, not on the server.
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: LISTING_TIME_ZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(value);
    const get = (type: string) => Number(parts.find(p => p.type === type)?.value);
    return utcDay(get('year'), get('month') - 1, get('day'));
}

// Turns node-ical's parsed output into de-duplicated feed events, skipping
// anything without usable dates or that ended before `windowStart`.
export function extractFeedEvents(parsed: CalendarResponse, windowStart: Date): FeedEvent[] {
    const byUid = new Map<string, FeedEvent>();

    for (const event of Object.values(parsed)) {
        if (!event || event.type !== 'VEVENT') continue;
        if (!event.start || !event.end) continue;
        if (typeof event.start === 'string' || typeof event.end === 'string') continue;
        if (isNaN(new Date(event.start).getTime()) || isNaN(new Date(event.end).getTime())) continue;

        const startDate = toReservationDate(event.start);
        const endDate = toReservationDate(event.end);

        if (endDate <= startDate) continue;
        if (endDate < windowStart) continue;

        const rawUid = typeof event.uid === 'string' ? event.uid.trim() : '';
        const uid = rawUid || `nouid:${startDate.toISOString()}/${endDate.toISOString()}`;

        byUid.set(uid, { uid, startDate, endDate });
    }

    return Array.from(byUid.values());
}

function dateKey(start: Date, end: Date): string {
    return `${start.toISOString()}/${end.toISOString()}`;
}

// Legacy reservations were stored at whatever midnight the server used, so
// compare them by calendar day (rounding to the nearest UTC day).
function roundToUtcDay(date: Date): Date {
    return new Date(Math.round(date.getTime() / DAY_MS) * DAY_MS);
}

// Decides what to do with each existing synced reservation and feed event.
// - Matches on the iCal UID, so a booking whose dates change is updated
//   rather than duplicated.
// - Reservations synced before UIDs were stored are matched by dates once,
//   and get their UID filled in.
// - Synced reservations no longer in the feed are deleted only if they have
//   not ended yet, so past stays are kept.
export function planSync(
    events: FeedEvent[],
    existing: ExistingSyncedReservation[],
    now: Date,
): SyncPlan {
    const plan: SyncPlan = { create: [], update: [], delete: [] };

    const byUid = new Map<string, ExistingSyncedReservation>();
    const legacyByDates = new Map<string, ExistingSyncedReservation[]>();
    const unclaimed = new Set<string>();

    for (const res of existing) {
        unclaimed.add(res.id);
        if (res.icalUid) {
            if (byUid.has(res.icalUid)) continue; // duplicate UID: extra copy is removed below
            byUid.set(res.icalUid, res);
        } else {
            const key = dateKey(roundToUtcDay(res.startDate), roundToUtcDay(res.endDate));
            const list = legacyByDates.get(key) ?? [];
            list.push(res);
            legacyByDates.set(key, list);
        }
    }

    const claim = (res: ExistingSyncedReservation, event: FeedEvent) => {
        unclaimed.delete(res.id);
        const changed =
            res.icalUid !== event.uid ||
            res.startDate.getTime() !== event.startDate.getTime() ||
            res.endDate.getTime() !== event.endDate.getTime();
        if (changed) plan.update.push({ id: res.id, event });
    };

    // First pass: UID matches, so legacy date matching can't steal them.
    const unmatched: FeedEvent[] = [];
    for (const event of events) {
        const res = byUid.get(event.uid);
        if (res) claim(res, event);
        else unmatched.push(event);
    }

    for (const event of unmatched) {
        const legacy = legacyByDates.get(dateKey(event.startDate, event.endDate))?.find(r => unclaimed.has(r.id));
        if (legacy) claim(legacy, event);
        else plan.create.push(event);
    }

    for (const res of existing) {
        if (!unclaimed.has(res.id)) continue;
        if (res.endDate >= now) plan.delete.push(res.id);
    }

    return plan;
}
