import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    BookingInput,
    DEFAULT_MIN_STAY,
    toStayDate,
    escapeHtml,
    formatUkDate,
    overlappingReservations,
    validateBooking,
} from './bookingRules';

const listing = { price: 150, guestCount: 4, minStay: 2 };

const input = (overrides: Partial<BookingInput> = {}): BookingInput => ({
    startDate: '2027-03-10T00:00:00.000Z',
    endDate: '2027-03-13T00:00:00.000Z',
    guestCount: 2,
    guestName: '  Jane Guest ',
    guestEmail: ' Jane@Example.com ',
    guestPhone: '+44 7700 900123',
    message: 'Hello',
    ...overrides,
});

function expectError(result: ReturnType<typeof validateBooking>, match: RegExp) {
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(match);
}

describe('validateBooking', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2027-03-01T12:00:00Z'));
    });
    afterEach(() => vi.useRealTimers());

    it('accepts a valid booking, recalculates the price and tidies inputs', () => {
        const result = validateBooking(input({ totalPrice: 1 } as Partial<BookingInput>), listing);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.booking).toMatchObject({
            nights: 3,
            totalPrice: 427.5,
            discountAmount: 22.5,
            guestCount: 2,
            guestName: 'Jane Guest',
            guestEmail: 'jane@example.com',
            message: 'Hello',
        });
    });

    it('adds the extra guest fee above the included guests', () => {
        const big = { ...listing, guestCount: 16, includedGuests: 6, extraGuestFee: 30 };
        const six = validateBooking(input({ guestCount: 6 }), big);
        const seven = validateBooking(input({ guestCount: 7 }), big);
        expect(six.ok && six.booking.totalPrice).toBe(427.5); // 3 × £150 less 5%
        expect(seven.ok && seven.booking.totalPrice).toBe(513); // 3 × £180 = £540 less £27
    });

    it('adds the cleaning fee and ticked extras, ignoring unknown ones', () => {
        const withExtras = { ...listing, cleaningFee: 160, extras: [{ id: 'cot', name: 'Cot', price: 15, per: 'stay' as const }, { id: 'room', name: 'Room', price: 40, per: 'night' as const }] };
        const result = validateBooking(input({ extraIds: ['room', 'made-up'] }), withExtras);
        // 3 × £150 = £450, + £160 cleaning, less 5% = £579.50, + 3 × £40 = £699.50
        expect(result.ok && result.booking).toMatchObject({ totalPrice: 699.5, cleaningFee: 160, extras: [{ id: 'room', amount: 120 }] });
    });

    it('never trusts a price sent by the client', () => {
        const result = validateBooking({ ...input(), totalPrice: 0 } as BookingInput, listing);
        expect(result.ok && result.booking.totalPrice).toBe(427.5);
    });

    it('counts nights correctly across the March clock change', () => {
        // Local midnights in the browser: 28 Mar is GMT, 31 Mar is BST (23:00Z the day before)
        const result = validateBooking(
            input({ startDate: '2027-03-27T00:00:00.000Z', endDate: '2027-03-30T23:00:00.000Z' }),
            listing
        );
        expect(result.ok && result.booking.nights).toBe(4);
    });

    describe('minimum stay', () => {
        it('rejects a stay shorter than the listing minimum', () => {
            expectError(
                validateBooking(input({ endDate: '2027-03-12T00:00:00.000Z' }), { ...listing, minStay: 3 }),
                /Minimum stay is 3 nights/
            );
        });

        it('accepts a stay of exactly the minimum', () => {
            expect(validateBooking(input({ endDate: '2027-03-12T00:00:00.000Z' }), listing).ok).toBe(true);
        });

        it(`defaults to ${DEFAULT_MIN_STAY} nights when the listing has none`, () => {
            expectError(
                validateBooking(input({ endDate: '2027-03-11T00:00:00.000Z' }), { ...listing, minStay: null }),
                new RegExp(`Minimum stay is ${DEFAULT_MIN_STAY} nights`)
            );
        });

        it('rejects stays over a year', () => {
            expectError(validateBooking(input({ endDate: '2028-03-20T00:00:00.000Z' }), listing), /longer than a year/);
        });
    });

    describe('dates', () => {
        it('rejects check-out on or before check-in', () => {
            expectError(validateBooking(input({ endDate: '2027-03-10T00:00:00.000Z' }), listing), /after check-in/);
            expectError(validateBooking(input({ endDate: '2027-03-08T00:00:00.000Z' }), listing), /after check-in/);
        });

        it('rejects a check-in in the past', () => {
            expectError(validateBooking(input({ startDate: '2027-02-20T00:00:00.000Z' }), listing), /in the past/);
        });

        it('allows check-in today even from a browser ahead of UTC', () => {
            expect(validateBooking(input({ startDate: '2027-03-01T00:00:00.000Z' }), listing).ok).toBe(true);
        });

        it.each([
            ['missing', { startDate: undefined }],
            ['not a string', { startDate: 123 }],
            ['invalid', { startDate: 'tomorrow' }],
        ])('rejects %s dates', (_name, overrides) => {
            expect(validateBooking(input(overrides as Partial<BookingInput>), listing).ok).toBe(false);
        });
    });

    describe('guests and contact details', () => {
        it('rejects more guests than the property sleeps', () => {
            expectError(validateBooking(input({ guestCount: 5 }), listing), /sleeps up to 4/);
        });

        it.each([0, -1, 1.5, 'two', null])('rejects guest count %j', (guestCount) => {
            expect(validateBooking(input({ guestCount }), listing).ok).toBe(false);
        });

        it('accepts a numeric string guest count', () => {
            expect(validateBooking(input({ guestCount: '3' }), listing).ok).toBe(true);
        });

        it.each(['', '   ', undefined, 42])('rejects missing name %j', (guestName) => {
            expect(validateBooking(input({ guestName }), listing).ok).toBe(false);
        });

        it.each(['not-an-email', 'a@b', 'a b@c.com'])('rejects email %s', (guestEmail) => {
            expectError(validateBooking(input({ guestEmail }), listing), /email/i);
        });

        it.each(['abc', '12', '+44 abc 1234'])('rejects phone %s', (guestPhone) => {
            expectError(validateBooking(input({ guestPhone }), listing), /phone/i);
        });

        it('caps long free-text fields', () => {
            const result = validateBooking(input({ guestName: 'x'.repeat(500), message: 'y'.repeat(5000) }), listing);
            expect(result.ok).toBe(true);
            if (!result.ok) return;
            expect(result.booking.guestName).toHaveLength(100);
            expect(result.booking.message).toHaveLength(2000);
        });

        it('stores an empty message as null', () => {
            const result = validateBooking(input({ message: '   ' }), listing);
            expect(result.ok && result.booking.message).toBeNull();
        });
    });
});

describe('overlappingReservations', () => {
    type Stay = { startDate: Date; endDate: Date };

    // Applies the Prisma filter to a reservation, the way MongoDB would
    function overlaps(filter: ReturnType<typeof overlappingReservations>, stay: Stay) {
        const start = filter.startDate as { lt: Date };
        const end = filter.endDate as { gt: Date };
        return stay.startDate < start.lt && stay.endDate > end.gt;
    }

    const utc = (d: string) => new Date(`${d}T00:00:00.000Z`);
    // A summer request from a UK browser: local midnights are 23:00Z the day before
    const filter = overlappingReservations('l1', new Date('2027-07-09T23:00:00Z'), new Date('2027-07-14T23:00:00Z'));

    it('scopes to the listing', () => {
        expect(filter.listingId).toBe('l1');
    });

    it.each([
        ['inside', { startDate: utc('2027-07-11'), endDate: utc('2027-07-13') }, true],
        ['covering', { startDate: utc('2027-07-05'), endDate: utc('2027-07-20') }, true],
        ['overlapping start', { startDate: utc('2027-07-08'), endDate: utc('2027-07-11') }, true],
        ['overlapping end', { startDate: utc('2027-07-14'), endDate: utc('2027-07-16') }, true],
        ['checking out on our check-in day (imported, UTC midnight)', { startDate: utc('2027-07-07'), endDate: utc('2027-07-10') }, false],
        ['checking in on our check-out day (imported, UTC midnight)', { startDate: utc('2027-07-15'), endDate: utc('2027-07-18') }, false],
        ['checking out on our check-in day (website, BST midnight)', { startDate: new Date('2027-07-06T23:00:00Z'), endDate: new Date('2027-07-09T23:00:00Z') }, false],
        ['well before', { startDate: utc('2027-07-01'), endDate: utc('2027-07-03') }, false],
    ])('%s', (_name, stay, expected) => {
        expect(overlaps(filter, stay)).toBe(expected);
    });
});

describe('escapeHtml', () => {
    it('escapes HTML special characters', () => {
        expect(escapeHtml(`<script>alert("x")</script> & 'y'`)).toBe(
            '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;'
        );
    });

    it('handles numbers, null and undefined', () => {
        expect(escapeHtml(5)).toBe('5');
        expect(escapeHtml(null)).toBe('');
        expect(escapeHtml(undefined)).toBe('');
    });

    it('escapes ampersands first so entities are not double-decoded', () => {
        expect(escapeHtml('&lt;')).toBe('&amp;lt;');
    });
});

describe('formatUkDate', () => {
    it('shows the UK calendar day for a BST local midnight', () => {
        expect(formatUkDate(new Date('2027-07-19T23:00:00Z'))).toMatch(/^Tuesday,? 20 July 2027$/);
    });

    it('shows the same day in winter', () => {
        expect(formatUkDate(new Date('2027-12-20T00:00:00Z'))).toMatch(/^Monday,? 20 December 2027$/);
    });
});

describe('toStayDate', () => {
    it('reads a calendar date as UTC midnight', () => {
        expect(toStayDate('2027-06-11')?.toISOString()).toBe('2027-06-11T00:00:00.000Z');
    });

    it.each([
        ['2027-06-10T22:00:00.000Z', 'Paris, summer'],
        ['2027-06-10T23:00:00.000Z', 'London, summer'],
        ['2027-06-11T04:00:00.000Z', 'New York, summer'],
        ['2027-06-10T15:00:00.000Z', 'Tokyo'],
    ])('rounds local midnight %s (%s) to the day the guest picked', (iso) => {
        expect(toStayDate(iso)?.toISOString()).toBe('2027-06-11T00:00:00.000Z');
    });

    it('rejects nonsense', () => {
        expect(toStayDate('not a date')).toBeNull();
        expect(toStayDate('2027-13-45')).toBeNull();
    });
});
