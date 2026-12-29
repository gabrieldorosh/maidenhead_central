// Host discounts (special offers) set on the manage page. Each is a percentage
// or a fixed amount off the stay, optionally only for stays of a minimum
// length or with check-in between two dates. A stay gets the one that takes
// the most off, up to MAX_OFFER_SHARE of the stay; the 5% direct booking
// discount then comes off what is left and cleaning. A percentage can also be
// for certain nights, like Airbnb's: each night then gets its best offer.
import { roundMoney, parseMoney } from './money';
import { ukDateKey } from './ukTime';

export interface ListingDiscount {
    id: string;
    label: string;
    percent?: number | null; // e.g. 10 for 10% off
    amount?: number | null; // e.g. 50 for £50 off the stay
    minNights?: number | null;
    startDate?: string | null; // check-in on or after, YYYY-MM-DD
    endDate?: string | null; // check-in on or before, YYYY-MM-DD
    onNights?: boolean | null; // the dates are nights of the stay, not check-in days
}

export interface AppliedOffer {
    id: string;
    label: string;
    amount: number;
}

export const MAX_DISCOUNTS = 10;
export const MAX_OFFER_SHARE = 0.8;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function discountApplies(discount: ListingDiscount, nights: number, checkIn?: string | null): boolean {
    if (discount.minNights && nights < discount.minNights) return false;
    if (discount.startDate || discount.endDate) {
        if (!checkIn) return false;
        if (discount.startDate && checkIn < discount.startDate) return false;
        if (discount.endDate && checkIn > discount.endDate) return false;
    }
    return true;
}

// Night of the stay as YYYY-MM-DD: 0 is the first
const nightKey = (checkIn: string, index: number) =>
    new Date(Date.parse(`${checkIn}T00:00:00Z`) + index * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

// The offers for a stay. They don't stack: the guest gets the one that takes
// the most off, or the best one for each night when some are for certain
// nights. Biggest first; offers with the same name are added up as one line.
// Never more than 80% off.
export function applyOffers(subtotal: number, nights: number, discounts: ListingDiscount[] | null | undefined, checkIn?: string | null): AppliedOffer[] {
    const cap = roundMoney(subtotal * MAX_OFFER_SHARE);
    let best: AppliedOffer | null = null;
    const longEnough = (discounts ?? []).filter((d) => !d.minNights || nights >= d.minNights);
    const wholeStay = longEnough.filter((d) => !d.onNights && discountApplies(d, nights, checkIn));
    for (const discount of wholeStay) {
        const raw = discount.percent ? (subtotal * discount.percent) / 100 : discount.amount ?? 0;
        const amount = roundMoney(Math.min(raw, cap));
        if (amount > 0 && (!best || amount > best.amount)) best = { id: discount.id, label: discount.label, amount };
    }
    const single = best ? [best] : [];

    const forNights = longEnough.filter((d) => d.onNights && d.percent);
    if (!forNights.length || !checkIn || nights < 1) return single;
    const everyNight = wholeStay.filter((d) => d.percent);
    const lines = new Map<string, { id: string; percents: number }>();
    for (let i = 0; i < nights; i++) {
        const night = nightKey(checkIn, i);
        const top = featuredOffer([...everyNight, ...forNights.filter((d) => discountApplies(d, nights, night))]);
        if (!top) continue;
        const line = lines.get(top.label) ?? { id: top.id, percents: 0 };
        lines.set(top.label, { ...line, percents: line.percents + Math.min(top.percent ?? 0, MAX_OFFER_SHARE * 100) });
    }
    const nightly = Array.from(lines, ([label, { id, percents }]) => ({ id, label, amount: roundMoney((subtotal / nights) * (percents / 100)) }))
        .sort((a, b) => b.amount - a.amount);
    const total = nightly.reduce((sum, { amount }) => sum + amount, 0);
    return total > (single[0]?.amount ?? 0) ? nightly : single;
}

// Short headline for a discount, e.g. "10% off" or "£50 off"
export function discountHeadline(discount: ListingDiscount): string {
    return discount.percent ? `${discount.percent}% off` : `£${discount.amount} off`;
}

// When a discount applies, in plain words for guests, e.g. "5+ nights, check-in 1 Jan to 28 Feb"
export function discountConditions(discount: ListingDiscount): string | null {
    const day = (value: string) => {
        const [y, m, d] = value.split('-').map(Number);
        return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
    };
    const parts: string[] = [];
    if (discount.minNights && discount.minNights > 1) parts.push(`${discount.minNights}+ nights`);
    if (discount.startDate && discount.endDate) parts.push(`${discount.onNights ? 'nights from' : 'check-in'} ${day(discount.startDate)} to ${day(discount.endDate)}`);
    else if (discount.startDate) parts.push(`check-in from ${day(discount.startDate)}`);
    else if (discount.endDate) parts.push(`check-in until ${day(discount.endDate)}`);
    if (!parts.length) return null;
    const text = parts.join(', ');
    return text.charAt(0).toUpperCase() + text.slice(1);
}

// The offer to feature on a card: the biggest percentage, else the biggest amount
export function featuredOffer(discounts: ListingDiscount[]): ListingDiscount | null {
    if (!discounts.length) return null;
    const byPercent = discounts.filter((d) => d.percent).sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0));
    if (byPercent.length) return byPercent[0];
    return [...discounts].sort((a, b) => (b.amount ?? 0) - (a.amount ?? 0))[0];
}

// One line per name for a card, e.g. "January offer · Up to 40% off". Of
// several with the same name, the ones for the shortest stays count.
export function offersByName(discounts: ListingDiscount[]): { id: string; label: string; headline: string }[] {
    return Array.from(new Set(discounts.map(({ label }) => label)), (label) => {
        const same = discounts.filter((d) => d.label === label);
        const shortest = Math.min(...same.map((d) => d.minNights ?? 0));
        const open = same.filter((d) => (d.minNights ?? 0) === shortest);
        const top = featuredOffer(open)!;
        const varies = open.some((d) => d.percent !== top.percent || d.amount !== top.amount);
        return { id: top.id, label, headline: `${varies ? 'Up to ' : ''}${discountHeadline(top)}` };
    });
}

// The nightly price once an offer is taken off, for listing cards. A percentage
// comes straight off the night; a fixed amount is spread over the shortest stay
// it can be used on (so `nights` says which stay length the price is for).
export function offerNightlyPrice(nightly: number, discount: ListingDiscount, minStay?: number | null): { amount: number; nights: number | null } {
    if (discount.percent) {
        return { amount: roundMoney(nightly * (1 - Math.min(discount.percent, MAX_OFFER_SHARE * 100) / 100)), nights: null };
    }
    const nights = Math.max(discount.minNights ?? 1, minStay ?? 1, 1);
    const stay = nightly * nights;
    const off = Math.min(discount.amount ?? 0, stay * MAX_OFFER_SHARE);
    return { amount: roundMoney((stay - off) / nights), nights };
}

// How a discount reads to guests and hosts, e.g. "10% off stays of 5+ nights"
export function describeDiscount(discount: ListingDiscount): string {
    const off = discount.percent ? `${discount.percent}% off` : `£${discount.amount} off`;
    const parts = [off];
    if (discount.minNights && discount.minNights > 1) parts.push(`stays of ${discount.minNights}+ nights`);
    if (discount.startDate && discount.endDate) parts.push(`${discount.onNights ? 'nights from' : 'check-in'} ${discount.startDate} to ${discount.endDate}`);
    else if (discount.startDate) parts.push(`check-in from ${discount.startDate}`);
    else if (discount.endDate) parts.push(`check-in until ${discount.endDate}`);
    return parts.join(', ');
}

type Result = { ok: true; discounts: ListingDiscount[] } | { ok: false; error: string };

// Checks the list the manage page sends. Unknown fields are dropped.
export function validateDiscounts(input: unknown, makeId: () => string): Result {
    if (!Array.isArray(input)) return { ok: false, error: 'Discounts must be a list' };
    if (input.length > MAX_DISCOUNTS) return { ok: false, error: `Up to ${MAX_DISCOUNTS} discounts` };
    const discounts: ListingDiscount[] = [];
    for (const raw of input) {
        if (!raw || typeof raw !== 'object') return { ok: false, error: 'Invalid discount' };
        const item = raw as Record<string, unknown>;
        const label = typeof item.label === 'string' ? item.label.trim() : '';
        if (!label || label.length > 40) return { ok: false, error: 'Give each discount a name of up to 40 characters' };

        const empty = (v: unknown) => v === undefined || v === null || v === '';
        const percent = empty(item.percent) ? null : Number(item.percent);
        const amount = empty(item.amount) ? null : parseMoney(item.amount);
        if ((percent === null) === (amount === null)) {
            return { ok: false, error: `"${label}": enter either a percentage or an amount` };
        }
        if (percent !== null && (!Number.isFinite(percent) || percent <= 0 || percent > 80 || roundMoney(percent) !== percent)) {
            return { ok: false, error: `"${label}": the percentage must be between 0 and 80` };
        }
        if (amount !== null && (amount <= 0 || amount > 100_000)) {
            return { ok: false, error: `"${label}": enter an amount like 50 or 49.99` };
        }

        const minNights = empty(item.minNights) ? null : Number(item.minNights);
        if (minNights !== null && (!Number.isInteger(minNights) || minNights < 1 || minNights > 365)) {
            return { ok: false, error: `"${label}": minimum nights must be a whole number from 1` };
        }
        const startDate = empty(item.startDate) ? null : String(item.startDate);
        const endDate = empty(item.endDate) ? null : String(item.endDate);
        if ((startDate && !DAY.test(startDate)) || (endDate && !DAY.test(endDate))) {
            return { ok: false, error: `"${label}": dates must be YYYY-MM-DD` };
        }
        if (startDate && endDate && endDate < startDate) {
            return { ok: false, error: `"${label}": the end date is before the start date` };
        }
        const onNights = item.onNights === true;
        if (onNights && (percent === null || !startDate || !endDate)) {
            return { ok: false, error: `"${label}": a discount for certain nights needs a percentage, a first night and a last night` };
        }
        const id = typeof item.id === 'string' && /^[a-z0-9-]{1,40}$/i.test(item.id) ? item.id : makeId();
        discounts.push({ id, label, percent, amount, minNights, startDate, endDate, ...(onNights ? { onNights } : {}) });
    }
    return { ok: true, discounts };
}

// Offers still open to new bookings (not past their last check-in date or night), for listing cards
export function currentOffers(discounts: ListingDiscount[] | null | undefined, today = ukDateKey()): ListingDiscount[] {
    return (discounts ?? []).filter((discount) => !discount.endDate || discount.endDate >= today);
}
