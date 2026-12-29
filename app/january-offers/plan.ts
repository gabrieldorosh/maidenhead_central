import type { ListingDiscount } from '../libs/discounts';

export const LABEL = 'January offer';

const nights = (first: number, last: number, percent: number, minNights?: number) => ({
    label: LABEL, percent, minNights: minNights ?? null, onNights: true,
    startDate: `2027-01-${String(first).padStart(2, '0')}`, endDate: `2027-01-${String(last).padStart(2, '0')}`,
});

// Airbnb's offers on 29 Dec 2026, by night. At Stonefield Park, Airbnb takes
// its weekly and monthly discounts off the lower price as well; offers here
// don't stack, so longer stays have their own percentage.
export const PLAN = [
    {
        id: '6767152367163c0d2200739c', name: 'Stonefield Park', path: '/listings/stonefield-park', price: 259, monthly: 37,
        offers: [nights(4, 7, 34), nights(4, 7, 44, 7), nights(4, 7, 58, 28)],
    },
    {
        id: '6766c2f0578a4d1595f78468', name: 'Edith Road', path: '/listings/edith-road', price: 379, monthly: 23,
        offers: [nights(4, 7, 40), nights(8, 10, 32), nights(11, 14, 28), nights(15, 17, 40), nights(18, 21, 32)],
    },
];

const isMonthly = (discount: ListingDiscount) => discount.minNights === 28 && !!discount.percent && !discount.startDate && !discount.endDate;

/** The home's discounts with the January offers added and the monthly one set. */
export const withJanuary = (discounts: ListingDiscount[], { offers, monthly }: Pick<(typeof PLAN)[number], 'offers' | 'monthly'>) =>
    [...discounts.map((discount) => (isMonthly(discount) ? { ...discount, percent: monthly } : discount)), ...offers];
