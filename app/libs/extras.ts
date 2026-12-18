// Extras a home offers (e.g. extra room, cot, high chair), set per home on the
// manage page and ticked by guests in the booking form. Not discounted.
import { parseMoney, roundMoney } from './money';

export type ExtraPer = 'stay' | 'night';

export interface ListingExtra {
    id: string;
    name: string;
    price: number;
    per: ExtraPer | string; // stored as text; anything but "night" is per stay
}

export interface ChosenExtra {
    id: string;
    name: string;
    price: number;
    per: ExtraPer | string;
    amount: number; // price, or price × nights
}

export const MAX_EXTRAS = 10;

export function extraPriceLabel(extra: Pick<ListingExtra, 'price' | 'per'>, format: (n: number) => string): string {
    return `${format(extra.price)} ${extra.per === 'night' ? '/ night' : 'per stay'}`;
}

// The guest's ticked extras, priced for the stay. Unknown ids are ignored.
export function chooseExtras(available: ListingExtra[] | null | undefined, chosenIds: unknown, nights: number): ChosenExtra[] {
    const ids = new Set(Array.isArray(chosenIds) ? chosenIds.filter((id): id is string => typeof id === 'string') : []);
    return (available ?? [])
        .filter((extra) => ids.has(extra.id))
        .map((extra) => ({
            ...extra,
            amount: roundMoney(extra.per === 'night' ? extra.price * Math.max(0, nights) : extra.price),
        }));
}

type Result = { ok: true; extras: ListingExtra[] } | { ok: false; error: string };

// Checks the list the manage page sends
export function validateExtras(input: unknown, makeId: () => string): Result {
    if (!Array.isArray(input)) return { ok: false, error: 'Extras must be a list' };
    if (input.length > MAX_EXTRAS) return { ok: false, error: `Up to ${MAX_EXTRAS} extras` };
    const extras: ListingExtra[] = [];
    for (const raw of input) {
        if (!raw || typeof raw !== 'object') return { ok: false, error: 'Invalid extra' };
        const item = raw as Record<string, unknown>;
        const name = typeof item.name === 'string' ? item.name.trim() : '';
        if (!name || name.length > 40) return { ok: false, error: 'Give each extra a name of up to 40 characters' };
        const price = parseMoney(item.price);
        if (price === null || price > 10_000) return { ok: false, error: `"${name}": enter a price like 15 or 12.50` };
        const per: ExtraPer = item.per === 'night' ? 'night' : 'stay';
        const id = typeof item.id === 'string' && /^[a-z0-9-]{1,40}$/i.test(item.id) ? item.id : makeId();
        extras.push({ id, name, price, per });
    }
    return { ok: true, extras };
}
