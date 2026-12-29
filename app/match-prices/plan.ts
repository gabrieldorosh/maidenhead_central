import type { ListingDiscount } from '../libs/discounts';

// Airbnb's own prices for these homes (29 Dec 2026). Its nightly price has
// cleaning folded in, so it's split out here. The website then takes 5% off.
export const PLAN = [
    {
        id: '6767152367163c0d2200739c', name: 'Stonefield Park', path: '/listings/stonefield-park',
        was: 309.25, price: 259, cleaningFee: 166, weekly: 15, monthly: 37,
    },
    {
        id: '6766c2f0578a4d1595f78468', name: 'Edith Road', path: '/listings/edith-road',
        was: 493.2, price: 379, cleaningFee: 296, weekly: 10, monthly: 22,
    },
];

const isStayDiscount = (discount: ListingDiscount, nights: number) =>
    discount.minNights === nights && !!discount.percent && !discount.startDate && !discount.endDate;

export const stayPercent = (discounts: ListingDiscount[], nights: number) =>
    discounts.find((discount) => isStayDiscount(discount, nights))?.percent ?? 0;

/** The home's discounts with new weekly and monthly percentages; the rest stay. */
export function newDiscounts(discounts: ListingDiscount[], weekly: number, monthly: number) {
    const rest = discounts.filter((discount) => !isStayDiscount(discount, 7) && !isStayDiscount(discount, 28));
    const stay = (nights: number, label: string, percent: number) =>
        ({ ...(discounts.find((discount) => isStayDiscount(discount, nights)) ?? { label, minNights: nights }), percent });
    return [...rest, stay(7, 'Weekly stay', weekly), stay(28, 'Monthly stay', monthly)];
}
