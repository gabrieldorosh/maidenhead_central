import { describe, expect, it } from 'vitest';

import { DIRECT_BOOKING_DISCOUNT_PERCENT, cardPrice, includedGuestsNote, guestsParam, nightlyPriceFor, nightlyPriceLabel, quoteStay, stayQuery } from './pricing';

describe('quoteStay', () => {
    it('takes 5% off for booking direct', () => {
        expect(DIRECT_BOOKING_DISCOUNT_PERCENT).toBe(5);
        expect(quoteStay(3, 150)).toEqual({ nights: 3, nightlyPrice: 150, subtotal: 450, offers: [], offersTotal: 0, discount: 22.5, cleaningFee: 0, extras: [], extrasTotal: 0, total: 427.5 });
    });

    it('rounds to the penny', () => {
        expect(quoteStay(1, 109.99).discount).toBe(5.5); // 5.4995
        expect(quoteStay(3, 0.1).subtotal).toBe(0.3); // not 0.30000000000000004
    });

    it('matches the Airbnb example with pence', () => {
        // Edith Road: 5 × £493.20 = £2,466, less 5% (£123.30) = £2,342.70
        expect(quoteStay(5, 493.2)).toMatchObject({ subtotal: 2466, discount: 123.3, total: 2342.7 });
    });

    it('can be switched off', () => {
        expect(quoteStay(2, 100, { discountPercent: 0 })).toMatchObject({ discount: 0, total: 200 });
    });

    it('never goes negative for no nights', () => {
        expect(quoteStay(0, 150)).toMatchObject({ subtotal: 0, discount: 0, total: 0 });
    });
});

describe('nightlyPriceFor', () => {
    // Edith Road on Airbnb: £493.20 up to 6 guests, +£30 per guest per night
    const edith = { price: 493.2, includedGuests: 6, extraGuestFee: 30 };

    it('charges the base price up to the included guests', () => {
        expect(nightlyPriceFor(edith, 1).nightlyPrice).toBe(493.2);
        expect(nightlyPriceFor(edith, 6)).toEqual({ nightlyPrice: 493.2, extraGuests: 0, extraGuestFee: 30 });
    });

    it('adds the fee for each extra guest', () => {
        expect(nightlyPriceFor(edith, 7)).toEqual({ nightlyPrice: 523.2, extraGuests: 1, extraGuestFee: 30 });
        expect(nightlyPriceFor(edith, 16).nightlyPrice).toBe(793.2);
    });

    it('is flat without both settings', () => {
        expect(nightlyPriceFor({ price: 150 }, 8).nightlyPrice).toBe(150);
        expect(nightlyPriceFor({ price: 150, includedGuests: 4, extraGuestFee: null }, 8).nightlyPrice).toBe(150);
        expect(nightlyPriceFor({ price: 150, includedGuests: null, extraGuestFee: 20 }, 8).nightlyPrice).toBe(150);
    });

    it('feeds the stay quote, discount included', () => {
        const q = quoteStay(5, nightlyPriceFor(edith, 7).nightlyPrice);
        expect(q).toMatchObject({ subtotal: 2616, discount: 130.8, total: 2485.2 }); // Airbnb's 7-guest nightly rate
    });

    it('describes the rule for guests', () => {
        expect(includedGuestsNote(edith)).toBe('for up to 6 guests');
        expect(includedGuestsNote({ price: 150 })).toBeNull();
    });
});

describe('nightlyPriceLabel', () => {
    const edith = { price: 493.2, includedGuests: 6, extraGuestFee: 30 };

    it('says "from" without a guest count when extra guests cost more', () => {
        expect(nightlyPriceLabel(edith)).toEqual({ amount: 493.2, from: true, forGuests: null });
    });

    it('shows the price for the searched guests', () => {
        expect(nightlyPriceLabel(edith, 8)).toEqual({ amount: 553.2, from: false, forGuests: 8 });
        expect(nightlyPriceLabel(edith, 2)).toEqual({ amount: 493.2, from: false, forGuests: 2 });
    });

    it('is a plain price for homes with one price', () => {
        expect(nightlyPriceLabel({ price: 150 }, 8)).toEqual({ amount: 150, from: false, forGuests: null });
        expect(nightlyPriceLabel({ price: 150 })).toEqual({ amount: 150, from: false, forGuests: null });
    });
});

describe('guestsParam', () => {
    it('reads whole numbers from 1', () => {
        expect(guestsParam('7')).toBe(7);
        expect(guestsParam(['3'])).toBe(3);
        for (const bad of [undefined, '', '0', '-2', '2.5', 'abc', '1000']) expect(guestsParam(bad)).toBeNull();
    });
});

describe('quoteStay with host offers', () => {
    const offers = [
        { id: 'w', label: 'Week offer', percent: 10, minNights: 5 },
        { id: 'x', label: 'January', amount: 100, startDate: '2027-01-01', endDate: '2027-01-31' },
    ];

    it('takes offers off first, then 5% of what is left', () => {
        const q = quoteStay(5, 200, { discounts: offers, checkIn: '2027-01-10' });
        // Offers don't stack: £1,000 − £100 = £900, less 5% (£45) = £855
        expect(q).toMatchObject({ subtotal: 1000, offersTotal: 100, discount: 45, total: 855 });
        expect(q.offers.map((o) => o.label)).toEqual(['Week offer']);
    });

    it('skips offers that do not apply', () => {
        expect(quoteStay(2, 200, { discounts: offers, checkIn: '2027-03-01' })).toMatchObject({ offersTotal: 0, total: 380 });
    });
});

describe('quoteStay with cleaning fee and extras', () => {
    it('takes 5% off cleaning, but not extras', () => {
        const extras = [{ id: 'cot', name: 'Cot', price: 15, per: 'stay' as const, amount: 15 }];
        const q = quoteStay(2, 100, { cleaningFee: 160, extras });
        // £200 + £160 cleaning = £360, less 5% = £342, + £15 cot = £357
        expect(q).toMatchObject({ discount: 18, cleaningFee: 160, extrasTotal: 15, total: 357 });
    });

    it("is 5% under Airbnb's total for the same prices", () => {
        // Edith Road, February 2027: Airbnb charged £1,433 for 3 nights and £2,683.70 for 7
        const discounts = [{ id: 'w', label: 'Weekly stay', percent: 10, minNights: 7 }];
        expect(quoteStay(3, 379, { cleaningFee: 296, discounts }).total).toBe(1361.35);
        expect(quoteStay(7, 379, { cleaningFee: 296, discounts }).total).toBe(2549.51);
    });

    it('charges nothing for no nights', () => {
        expect(quoteStay(0, 100, { cleaningFee: 160 })).toMatchObject({ cleaningFee: 0, total: 0 });
    });
});

describe('cardPrice', () => {
    const stonefield = { price: 150, minStay: 2, cleaningFee: 160, includedGuests: 2, extraGuestFee: 20 };

    it('totals the minimum stay with cleaning and the direct discount', () => {
        // 2 × 150 = 300, plus 160 cleaning, less 5%
        expect(cardPrice(stonefield)).toEqual({ total: 437, was: null, offerId: null, nights: 2, datesSearched: false, from: true, forGuests: null, minStay: 2, tooShort: false });
    });

    it('uses the searched dates and guests', () => {
        const p = cardPrice(stonefield, { guests: 4, startDate: '2027-03-15T00:00:00+00:00', endDate: '2027-03-18T00:00:00+00:00' });
        // 3 × 190 = 570, plus 160, less 5%
        expect(p).toEqual({ total: 693.5, was: null, offerId: null, nights: 3, datesSearched: true, from: false, forGuests: 4, minStay: 2, tooShort: false });
    });

    it('keeps the picked day across clock changes', () => {
        expect(cardPrice(stonefield, { startDate: '2027-03-27T00:00:00+00:00', endDate: '2027-03-29T00:00:00+01:00' }).nights).toBe(2);
    });

    it('shows the price before an offer that applies', () => {
        const p = cardPrice({ ...stonefield, discounts: [{ id: 'a', label: 'Winter', percent: 10 }] });
        // 300 less 30 = 270, plus 160, less 5%; was 460 less 5%
        expect(p).toMatchObject({ total: 408.5, was: 437 });
    });

    it('prices the featured offer when no dates are searched', () => {
        const edith = { price: 493.2, minStay: 3, cleaningFee: 250, includedGuests: 6, extraGuestFee: 30,
            discounts: [{ id: 'x', label: 'Christmas discount!', percent: 40, startDate: '2026-12-18', endDate: '2027-01-05' }] };
        // 3 × 493.20 = 1479.60, less 40% = 887.76, plus 250, less 5%
        expect(cardPrice(edith, { today: '2026-12-20' })).toMatchObject({ total: 1080.87, was: 1643.12, nights: 3 });
        // Before the window opens, priced from its first check-in day
        expect(cardPrice(edith, { today: '2026-12-01' })).toMatchObject({ total: 1080.87 });
        // Once it ends, the full price
        expect(cardPrice(edith, { today: '2027-01-06' })).toMatchObject({ total: 1643.12, was: null });
    });

    it('leaves out an offer the minimum stay is too short for', () => {
        const p = cardPrice({ ...stonefield, discounts: [{ id: 'w', label: 'Week', percent: 8, minNights: 7 }] }, { today: '2027-02-01' });
        expect(p).toMatchObject({ nights: 2, total: 437, was: null, offerId: null });
    });

    it('ignores a broken date range', () => {
        expect(cardPrice(stonefield, { startDate: 'nope', endDate: '2027-03-18' })).toMatchObject({ nights: 2, datesSearched: false });
    });

    it('flags a search shorter than the minimum stay', () => {
        expect(cardPrice(stonefield, { startDate: '2027-03-15', endDate: '2027-03-16' })).toMatchObject({ nights: 1, minStay: 2, tooShort: true });
        expect(cardPrice(stonefield, { startDate: '2027-03-15', endDate: '2027-03-17' })).toMatchObject({ tooShort: false });
        expect(cardPrice({ ...stonefield, minStay: null })).toMatchObject({ minStay: 2, tooShort: false });
    });
});

describe('stayQuery', () => {
    it('keeps the calendar days the guest searched for', () => {
        expect(stayQuery({ guests: 4, startDate: '2027-07-01T00:00:00+01:00', endDate: '2027-07-04T00:00:00+01:00' }))
            .toBe('?guests=4&startDate=2027-07-01&endDate=2027-07-04');
    });

    it('needs both dates, and is empty without a search', () => {
        expect(stayQuery({ guests: 2, startDate: '2027-07-01' })).toBe('?guests=2');
        expect(stayQuery({})).toBe('');
    });
});
