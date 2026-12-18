import { formatPounds, roundMoney } from './money';

// Website prices (#52): guests booking direct get a discount on the nightly
// price, so the site is always cheaper than Airbnb. Shared by the listing
// page, the booking request API and emails, so the total is the same
// everywhere. Pounds and pence, rounded to the penny.

export const DIRECT_BOOKING_DISCOUNT_PERCENT = 5;

export interface StayQuote {
    nights: number;
    nightlyPrice: number;
    subtotal: number; // nights × nightly price
    discount: number; // direct booking discount, in pounds and pence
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

// Short line for the listing page, e.g. "Price for up to 6 guests, then £30 a night per extra guest"
export function extraGuestNote(listing: GuestPricing): string | null {
    const included = listing.includedGuests ?? 0;
    const fee = listing.extraGuestFee ?? 0;
    if (included < 1 || fee <= 0) return null;
    return `Price for up to ${included} guest${included === 1 ? '' : 's'}, then ${formatPounds(fee)} a night per extra guest`;
}

export function quoteStay(nights: number, nightlyPrice: number, discountPercent = DIRECT_BOOKING_DISCOUNT_PERCENT): StayQuote {
    const safeNights = Math.max(0, Math.floor(nights));
    const subtotal = roundMoney(safeNights * nightlyPrice);
    const discount = roundMoney((subtotal * discountPercent) / 100);
    return { nights: safeNights, nightlyPrice, subtotal, discount, total: roundMoney(subtotal - discount) };
}
