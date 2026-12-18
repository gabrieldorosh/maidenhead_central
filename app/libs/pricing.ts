// Website prices (#52): guests booking direct get a discount on the nightly
// price, so the site is always cheaper than Airbnb. Shared by the listing
// page, the booking request API and emails, so the total is the same
// everywhere. Whole pounds, as totals are stored as integers.

export const DIRECT_BOOKING_DISCOUNT_PERCENT = 5;

export interface StayQuote {
    nights: number;
    nightlyPrice: number;
    subtotal: number; // nights × nightly price
    discount: number; // direct booking discount, in pounds
    total: number; // what the guest pays
}

export function quoteStay(nights: number, nightlyPrice: number, discountPercent = DIRECT_BOOKING_DISCOUNT_PERCENT): StayQuote {
    const safeNights = Math.max(0, Math.floor(nights));
    const subtotal = safeNights * nightlyPrice;
    const discount = Math.round((subtotal * discountPercent) / 100);
    return { nights: safeNights, nightlyPrice, subtotal, discount, total: subtotal - discount };
}
