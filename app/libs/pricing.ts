import { formatPounds, roundMoney } from './money';
import { AppliedOffer, ListingDiscount, applyOffers } from './discounts';
import { ChosenExtra } from './extras';

// Website prices (#52): guests booking direct get a discount on the nightly
// price, so the site is always cheaper than Airbnb. Shared by the listing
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

// Short line for the listing page, e.g. "Price for up to 6 guests, then £30 / night per extra guest"
export function extraGuestNote(listing: GuestPricing): string | null {
    const included = listing.includedGuests ?? 0;
    const fee = listing.extraGuestFee ?? 0;
    if (included < 1 || fee <= 0) return null;
    return `Price for up to ${included} guest${included === 1 ? '' : 's'}, then ${formatPounds(fee)} / night per extra guest`;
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
    cleaningFee?: number | null; // once per stay, not discounted
    extras?: ChosenExtra[]; // already priced for the stay, not discounted
}

export function quoteStay(nights: number, nightlyPrice: number, options: QuoteOptions = {}): StayQuote {
    const { discountPercent = DIRECT_BOOKING_DISCOUNT_PERCENT, discounts, checkIn, extras = [] } = options;
    const safeNights = Math.max(0, Math.floor(nights));
    const subtotal = roundMoney(safeNights * nightlyPrice);
    const offers = applyOffers(subtotal, safeNights, discounts, checkIn);
    const offersTotal = roundMoney(offers.reduce((sum, offer) => sum + offer.amount, 0));
    const afterOffers = roundMoney(subtotal - offersTotal);
    const discount = roundMoney((afterOffers * discountPercent) / 100);
    const cleaningFee = safeNights > 0 ? roundMoney(options.cleaningFee ?? 0) : 0;
    const extrasTotal = safeNights > 0 ? roundMoney(extras.reduce((sum, extra) => sum + extra.amount, 0)) : 0;
    const total = roundMoney(afterOffers - discount + cleaningFee + extrasTotal);
    return { nights: safeNights, nightlyPrice, subtotal, offers, offersTotal, discount, cleaningFee, extras: safeNights > 0 ? extras : [], extrasTotal, total };
}
