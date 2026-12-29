import { describe, expect, it } from 'vitest';

import { addMonths, buildCalendarRows, monthDays } from './reservationCalendar';
import { stayDayKey } from './ukTime';

const listings = [
    { id: 'a', title: 'Stonefield Park' },
    { id: 'b', title: 'High Town Road' },
];

describe('monthDays', () => {
    it('lists every day, including leap days', () => {
        expect(monthDays(2028, 1)).toHaveLength(29);
        expect(monthDays(2027, 1)).toHaveLength(28);
        expect(monthDays(2027, 11)[30]).toBe('2027-12-31');
    });
});

describe('addMonths', () => {
    it('wraps across years', () => {
        expect(addMonths(2027, 11, 1)).toEqual({ year: 2028, month: 0 });
        expect(addMonths(2027, 0, -1)).toEqual({ year: 2026, month: 11 });
    });
});

describe('stayDayKey', () => {
    it('reads UTC midnights and older BST local midnights as the same day', () => {
        expect(stayDayKey('2027-07-20T00:00:00.000Z')).toBe('2027-07-20');
        expect(stayDayKey('2027-07-19T23:00:00.000Z')).toBe('2027-07-20');
    });
});

describe('buildCalendarRows', () => {
    const reservations = [
        { id: 'r1', listingId: 'a', startDate: '2027-03-30T00:00:00Z', endDate: '2027-04-02T00:00:00Z', totalPrice: 450, source: 'website' },
        { id: 'r2', listingId: 'a', startDate: '2027-04-02T00:00:00Z', endDate: '2027-04-04T00:00:00Z', totalPrice: 0, source: 'ical' },
        { id: 'r3', listingId: 'b', startDate: '2027-04-10T00:00:00Z', endDate: '2027-04-11T00:00:00Z', totalPrice: 120, source: 'manual', guestName: 'Sam' },
        { id: 'r4', listingId: 'b', startDate: '2027-04-20T00:00:00Z', endDate: '2027-04-22T00:00:00Z', totalPrice: 0, source: 'blocked' },
    ];
    const rows = buildCalendarRows(listings, reservations, 2027, 3); // April 2027
    const cell = (row: number, day: number) => rows[row].cells[day - 1];

    it('has a row per home and a cell per day', () => {
        expect(rows.map((r) => r.title)).toEqual(['Stonefield Park', 'High Town Road']);
        expect(rows[0].cells).toHaveLength(30);
    });

    it('marks nights from check-in up to but not including check-out', () => {
        expect(cell(0, 1).stay).toMatchObject({ id: 'r1', kind: 'website', isFirstShown: true, isLastNight: true, nights: 3, shownNights: 1 });
        // Check-out day of r1 is check-in day of r2: back to back
        expect(cell(0, 2).stay).toMatchObject({ id: 'r2', kind: 'airbnb', label: 'Airbnb', isFirstShown: true, isLastNight: false, shownNights: 2 });
        expect(cell(0, 3).stay).toMatchObject({ id: 'r2', isFirstShown: false, isLastNight: true });
        expect(cell(0, 4).stay).toBeNull();
    });

    it('labels manual bookings with the guest name and blocks as Blocked', () => {
        expect(cell(1, 10).stay).toMatchObject({ kind: 'manual', label: 'Sam', nights: 1 });
        expect(cell(1, 11).stay).toBeNull();
        expect(cell(1, 20).stay).toMatchObject({ kind: 'blocked', label: 'Blocked' });
    });

    it('counts booked nights in the month', () => {
        expect(rows[0].bookedNights).toBe(3); // 1 April from r1, 2-3 April from r2
        expect(rows[1].bookedNights).toBe(3);
    });
});
