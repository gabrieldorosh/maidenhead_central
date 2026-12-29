import { parseMoney } from './money';
// Manual bookings (#49) and blocked dates (#46), added by an admin from the
// listing settings page. Pure validation, so it can be tested without a database.
import { toStayDate } from './bookingRules';
import { RESERVATION_SOURCE } from './reservationSource';

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_NIGHTS = 365;
const MAX_DAYS_AHEAD = 3 * 365;
const MAX_PRICE_GBP = 100_000;

export type ManualKind = typeof RESERVATION_SOURCE.MANUAL | typeof RESERVATION_SOURCE.BLOCKED;

export interface ValidManualEntry {
    source: ManualKind;
    startDate: Date;
    endDate: Date;
    nights: number;
    totalPrice: number;
    guestName: string | null;
    note: string | null;
    websiteOnly: boolean; // blocked here, but left out of the calendar sent to Airbnb
}

type Result = { ok: true; entry: ValidManualEntry } | { ok: false; error: string };

const trimmed = (value: unknown, max: number) =>
    typeof value === 'string' ? value.trim().slice(0, max) || null : null;

export function validateManualEntry(input: Record<string, unknown>, now = new Date()): Result {
    const kind = input.kind;
    if (kind !== RESERVATION_SOURCE.MANUAL && kind !== RESERVATION_SOURCE.BLOCKED) {
        return { ok: false, error: 'Choose whether to block the dates or add a booking' };
    }

    // Dates come from <input type="date">: "YYYY-MM-DD" only
    const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
    if (!isDay(input.startDate) || !isDay(input.endDate)) {
        return { ok: false, error: 'Choose the first and last dates' };
    }
    const startDate = toStayDate(input.startDate);
    const endDate = toStayDate(input.endDate);
    if (!startDate || !endDate) {
        return { ok: false, error: 'Those dates are not valid' };
    }

    const nights = Math.round((endDate.getTime() - startDate.getTime()) / DAY_MS);
    if (nights < 1) {
        return { ok: false, error: 'The end date must be after the start date' };
    }
    if (nights > MAX_NIGHTS) {
        return { ok: false, error: 'Block a year or less at a time' };
    }
    // Past dates can be entered (to record a stay), but not far into the future by typo
    if (startDate.getTime() > now.getTime() + MAX_DAYS_AHEAD * DAY_MS) {
        return { ok: false, error: 'That start date is more than three years away' };
    }

    const note = trimmed(input.note, 500);

    if (kind === RESERVATION_SOURCE.BLOCKED) {
        return {
            ok: true,
            entry: { source: kind, startDate, endDate, nights, totalPrice: 0, guestName: null, note, websiteOnly: input.websiteOnly === true },
        };
    }

    const guestName = trimmed(input.guestName, 100);
    if (!guestName) {
        return { ok: false, error: "Enter the guest's name" };
    }
    const rawPrice = input.totalPrice === '' || input.totalPrice == null ? 0 : parseMoney(input.totalPrice);
    if (rawPrice === null || rawPrice < 0 || rawPrice > MAX_PRICE_GBP) {
        return { ok: false, error: 'Enter the total price, like 450 or 450.50, or leave it empty' };
    }

    return {
        ok: true,
        entry: { source: kind, startDate, endDate, nights, totalPrice: rawPrice, guestName, note, websiteOnly: false },
    };
}
