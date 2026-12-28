import { format, parseISO } from 'date-fns';
import { describe, expect, it } from 'vitest';

import { stayIsFree, endsOfRuns, unbookableDays } from './unbookableDays';

const stay = (startDate: string, endDate: string) => ({
    startDate: `${startDate}T00:00:00.000Z`,
    endDate: `${endDate}T00:00:00.000Z`,
});

function days(reservations: ReturnType<typeof stay>[], minStay: number, today = '2026-12-01') {
    const { booked, tooShort } = unbookableDays(reservations, minStay, today);
    const list = (dates: Date[]) => dates.map((date) => format(date, 'MM-dd'));
    return { booked: list(booked), tooShort: list(tooShort) };
}

describe('unbookableDays', () => {
    it('blocks the free nights before a booking when the minimum stay no longer fits', () => {
        // Edith Road: today is the 22nd, next booking checks in on the 24th
        expect(days([stay('2026-12-24', '2026-12-27')], 3, '2026-12-22')).toEqual({
            booked: ['12-24', '12-25', '12-26'],
            tooShort: ['12-22', '12-23'],
        });
    });

    it('leaves the same gap open when the minimum stay fits exactly', () => {
        // The 24th stays selectable as a check-out day
        expect(days([stay('2026-12-24', '2026-12-27')], 2, '2026-12-22')).toEqual({
            booked: ['12-25', '12-26'],
            tooShort: [],
        });
    });

    it('blocks a short gap between two bookings, but not the days around them', () => {
        const reservations = [stay('2026-12-15', '2026-12-18'), stay('2026-12-10', '2026-12-13')];
        expect(days(reservations, 3)).toEqual({
            booked: ['12-11', '12-12', '12-15', '12-16', '12-17'],
            tooShort: ['12-13', '12-14'],
        });
    });

    it('treats a changeover day between back-to-back bookings as booked', () => {
        expect(days([stay('2026-12-10', '2026-12-12'), stay('2026-12-12', '2026-12-14')], 2)).toEqual({
            booked: ['12-11', '12-12', '12-13'],
            tooShort: [],
        });
    });

    it('copes with overlapping bookings from two calendars', () => {
        expect(days([stay('2026-12-10', '2026-12-16'), stay('2026-12-12', '2026-12-14')], 2)).toEqual({
            booked: ['12-11', '12-12', '12-13', '12-14', '12-15'],
            tooShort: [],
        });
    });

    it('counts nights across the clock change', () => {
        // Clocks go forward on 28 March 2027
        const around = (minStay: number) =>
            days([stay('2027-03-20', '2027-03-27'), stay('2027-03-30', '2027-04-02')], minStay, '2027-03-20').tooShort;
        expect(around(3)).toEqual([]);
        expect(around(4)).toEqual(['03-27', '03-28', '03-29']);
    });

    it('blocks nothing without bookings', () => {
        expect(days([], 3)).toEqual({ booked: [], tooShort: [] });
    });
});

describe('stayIsFree', () => {
    const booked = [{ startDate: '2027-02-10T00:00:00.000Z', endDate: '2027-02-14T00:00:00.000Z' }];
    const free = (start: string, end: string) => stayIsFree(booked, start, end, '2027-02-01');

    it('allows stays that only touch a booking', () => {
        expect(free('2027-02-07', '2027-02-10')).toBe(true);
        expect(free('2027-02-14', '2027-02-16')).toBe(true);
    });

    it('refuses overlaps, past dates and nonsense', () => {
        expect(free('2027-02-09', '2027-02-11')).toBe(false);
        expect(free('2027-02-08', '2027-02-20')).toBe(false);
        expect(free('2027-01-30', '2027-02-03')).toBe(false);
        expect(free('2027-02-05', '2027-02-05')).toBe(false);
        expect(free('2027-02-30', '2027-03-04')).toBe(false);
    });
});

describe('endsOfRuns', () => {
    const day = (key: string) => parseISO(key);
    it('keeps the first and last day of each run, whatever the order', () => {
        const days = ['2026-10-25', '2026-10-24', '2026-10-26', '2026-10-30', '2026-11-02', '2026-11-03'].map(day);
        expect(endsOfRuns(days)).toEqual(['2026-10-24', '2026-10-26', '2026-10-30', '2026-11-02', '2026-11-03'].map(day));
        expect(endsOfRuns([])).toEqual([]);
    });
});
