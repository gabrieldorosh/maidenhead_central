import { roundMoney } from './money';
import { AppliedOffer, ListingDiscount, applyOffers, currentOffers, featuredOffer } from './discounts';
import { ChosenExtra } from './extras';

// Website prices (#52): guests booking direct get a discount on the nightly
// price and the cleaning fee. With the same prices as Airbnb, whose totals
// include cleaning, that makes the site 5% cheaper. Shared by the listing
// page, the booking request API and emails, so the total is the same
// everywhere. Pounds and pence, rounded to the penny.

export const DIRECT_BOOKING_DISCOUNT_PERCENT = 5;

export interface StayQuote {
    nights: number;
    nightlyPrice: number;
    subtotal: number; // nights × nightly price
    offers: AppliedOffer[]; // host discounts that apply, taken off first
    offersTotal: number;
    discount: number; // direct booking discount, in pounds and pence
    cleaningFee: number;
    extras: ChosenExtra[];
    extrasTotal: number;
    total: number; // what the guest pays
}

export interface GuestPricing {
    price: number; // nightly price for up to includedGuests
    includedGuests?: number | null; // guests the nightly price covers (unset = all)
    extraGuestFee?: number | null; // per extra guest, per night (unset or 0 = none)
}

export interface GuestNightly {
    nightlyPrice: number; // price + extra guest fees
    extraGuests: number;
    extraGuestFee: number;
}

// Nightly price for a party size (#89): e.g. £493 covers 6 guests, then £30 a
// night for each guest over 6. Without both settings, the price is flat.
export function nightlyPriceFor(listing: GuestPricing, guests: number): GuestNightly {
    const included = listing.includedGuests ?? 0;
    const fee = listing.extraGuestFee ?? 0;
    if (included < 1 || fee <= 0) {
        return { nightlyPrice: listing.price, extraGuests: 0, extraGuestFee: 0 };
    }
    const extraGuests = Math.max(0, Math.floor(guests) - included);
    return { nightlyPrice: roundMoney(listing.price + extraGuests * fee), extraGuests, extraGuestFee: fee };
}

// Who the price is for, e.g. "for up to 6 guests". The extra guest cost
// itself isn't shown: guests see it in the total once they pick a party size.
export function includedGuestsNote(listing: GuestPricing): string | null {
    const included = listing.includedGuests ?? 0;
    const fee = listing.extraGuestFee ?? 0;
    if (included < 1 || fee <= 0) return null;
    return `for up to ${included} guest${included === 1 ? '' : 's'}`;
}

// Nightly price on cards and the listing page. With a guest count (from a
// search), the price for that many guests; without one, homes with an extra
// guest fee say "from" the base price.
export function nightlyPriceLabel(listing: GuestPricing, guests?: number | null): { amount: number; from: boolean; forGuests: number | null } {
    const hasGuestPricing = (listing.includedGuests ?? 0) >= 1 && (listing.extraGuestFee ?? 0) > 0;
    if (!hasGuestPricing) return { amount: listing.price, from: false, forGuests: null };
    if (guests && guests >= 1) {
        return { amount: nightlyPriceFor(listing, guests).nightlyPrice, from: false, forGuests: Math.floor(guests) };
    }
    return { amount: listing.price, from: true, forGuests: null };
}

// Reads ?guests= or ?guestCount= from a URL: a whole number from 1, else null
export function guestsParam(value: unknown): number | null {
    const n = Number(Array.isArray(value) ? value[0] : value);
    return Number.isInteger(n) && n >= 1 && n <= 100 ? n : null;
}

export interface QuoteOptions {
    discountPercent?: number; // direct booking discount, default 5
    discounts?: ListingDiscount[] | null; // host's offers
    checkIn?: string | null; // YYYY-MM-DD, for date-limited offers
    cleaningFee?: number | null; // once per stay; the direct discount applies, host offers don't
    extras?: ChosenExtra[]; // already priced for the stay, not discounted
}

export function quoteStay(nights: number, nightlyPrice: number, options: QuoteOptions = {}): StayQuote {
    const { discountPercent = DIRECT_BOOKING_DISCOUNT_PERCENT, discounts, checkIn, extras = [] } = options;
    const safeNights = Math.max(0, Math.floor(nights));
    const subtotal = roundMoney(safeNights * nightlyPrice);
    const offers = applyOffers(subtotal, safeNights, discounts, checkIn);
    const offersTotal = roundMoney(offers.reduce((sum, offer) => sum + offer.amount, 0));
    const afterOffers = roundMoney(subtotal - offersTotal);
    const cleaningFee = safeNights > 0 ? roundMoney(options.cleaningFee ?? 0) : 0;
    const discount = roundMoney(((afterOffers + cleaningFee) * discountPercent) / 100);
    const extrasTotal = safeNights > 0 ? roundMoney(extras.reduce((sum, extra) => sum + extra.amount, 0)) : 0;
    const total = roundMoney(afterOffers - discount + cleaningFee + extrasTotal);
    return { nights: safeNights, nightlyPrice, subtotal, offers, offersTotal, discount, cleaningFee, extras: safeNights > 0 ? extras : [], extrasTotal, total };
}

export interface CardPrice {
    total: number; // what the guest pays for the stay, cleaning included
    was: number | null; // total before host offers, when one applies
    offerId: string | null; // the host offer in the total, if any
    nights: number;
    datesSearched: boolean; // true: total for the searched dates; false: for the minimum stay
    from: boolean; // price depends on guests and none were searched for
    forGuests: number | null;
    minStay: number;
    tooShort: boolean; // the searched stay is shorter than the home's minimum
}

// Calendar day from a search param such as "2027-03-15T00:00:00+01:00"
export function dayParam(value: unknown): string | null {
    const s = Array.isArray(value) ? value[0] : value;
    return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null;
}

// Keeps a search's dates and guests on the link to a home, so they're already
// filled in there
export function stayQuery(search: { guests?: number | null; startDate?: unknown; endDate?: unknown }): string {
    const params = new URLSearchParams();
    if (search.guests) params.set('guests', String(search.guests));
    const start = dayParam(search.startDate);
    const end = dayParam(search.endDate);
    if (start && end) {
        params.set('startDate', start);
        params.set('endDate', end);
    }
    const query = params.toString();
    return query ? `?${query}` : '';
}

function nightsBetween(start: string, end: string): number {
    const [a, b] = [start, end].map((d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)));
    return Math.round((b - a) / 86_400_000);
}

// Price on homepage and search cards: the stay total with the cleaning fee and
// direct booking discount, the same figure the listing page totals to. For the
// searched dates when there are some, else for the minimum stay.
export function cardPrice(
    listing: GuestPricing & { minStay?: number | null; cleaningFee?: number | null; discounts?: ListingDiscount[] | null },
    search: { guests?: number | null; startDate?: unknown; endDate?: unknown; today?: string } = {},
): CardPrice {
    const nightly = nightlyPriceLabel(listing, search.guests);
    const start = dayParam(search.startDate);
    const end = dayParam(search.endDate);
    const searchedNights = start && end ? nightsBetween(start, end) : 0;
    const datesSearched = searchedNights > 0;
    // Without dates, price the minimum stay at the earliest check-in that the
    // best offer for that length covers, so the card's offer and price agree
    const minStay = Math.max(1, listing.minStay || 2);
    const nights = datesSearched ? searchedNights : minStay;
    let checkIn = datesSearched ? start : null;
    if (!datesSearched) {
        const today = search.today ?? new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date());
        const offer = featuredOffer(currentOffers(listing.discounts, today).filter((d) => (d.minNights ?? 0) <= nights));
        checkIn = offer?.startDate && offer.startDate > today ? offer.startDate : today;
    }
    const quote = quoteStay(nights, nightly.amount, {
        discounts: listing.discounts,
        checkIn,
        cleaningFee: listing.cleaningFee,
    });
    return {
        total: quote.total,
        was: quote.offersTotal > 0 ? quoteStay(nights, nightly.amount, { cleaningFee: listing.cleaningFee }).total : null,
        offerId: quote.offers[0]?.id ?? null,
        nights,
        datesSearched,
        from: nightly.from,
        forGuests: nightly.forGuests,
        minStay,
        tooShort: datesSearched && searchedNights < minStay,
    };
}
