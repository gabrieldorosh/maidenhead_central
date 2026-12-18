import { describe, expect, it } from 'vitest';

import {
    addDaysToKey,
    buildTurnovers,
    turnoverKey,
    diffSchedules,
    getCleaningFee,
    hasChanges,
    PLACEHOLDER_CLEANING_FEE_GBP,
    scheduleChangesSince,
    ScheduleReservation,
    Turnover,
    ukDateKey,
} from './cleaningSchedule';

const utc = (d: string) => new Date(`${d}T00:00:00.000Z`);
const bst = (d: string) => new Date(new Date(`${d}T00:00:00.000Z`).getTime() - 60 * 60 * 1000); // browser midnight in summer
const stay = (listingId: string, start: Date, end: Date): ScheduleReservation => ({ listingId, startDate: start, endDate: end });

describe('getCleaningFee', () => {
    it('defaults to the £50 placeholder', () => {
        expect(getCleaningFee({})).toEqual({ amount: PLACEHOLDER_CLEANING_FEE_GBP, isPlaceholder: true });
        expect(PLACEHOLDER_CLEANING_FEE_GBP).toBe(50);
    });

    it('uses CLEANING_FEE_GBP once agreed', () => {
        expect(getCleaningFee({ CLEANING_FEE_GBP: '45' })).toEqual({ amount: 45, isPlaceholder: false });
        expect(getCleaningFee({ CLEANING_FEE_GBP: '47.50' })).toEqual({ amount: 47.5, isPlaceholder: false });
    });

    it.each(['', 'fifty', '-5', '£50', '50.123'])('ignores invalid value %j', (value) => {
        expect(getCleaningFee({ CLEANING_FEE_GBP: value }).isPlaceholder).toBe(true);
    });
});

describe('date keys', () => {
    it('reads UK dates for BST and UTC midnights', () => {
        expect(ukDateKey(bst('2027-07-20'))).toBe('2027-07-20');
        expect(ukDateKey(utc('2027-07-20'))).toBe('2027-07-20');
    });

    it('adds days across month and year ends', () => {
        expect(addDaysToKey('2027-01-31', 1)).toBe('2027-02-01');
        expect(addDaysToKey('2027-12-31', 1)).toBe('2028-01-01');
        expect(addDaysToKey('2027-03-01', -1)).toBe('2027-02-28');
    });
});

describe('buildTurnovers', () => {
    it('makes a clean after each check-out with the next arrival', () => {
        const turnovers = buildTurnovers(
            [
                stay('A', utc('2027-07-01'), utc('2027-07-04')),
                stay('A', utc('2027-07-04'), utc('2027-07-08')), // same-day turnover
                stay('A', utc('2027-07-12'), utc('2027-07-15')),
            ],
            '2027-07-01',
            '2027-07-31'
        );
        expect(turnovers).toEqual([
            { listingId: 'A', checkOut: '2027-07-04', nextCheckIn: '2027-07-04', sameDay: true },
            { listingId: 'A', checkOut: '2027-07-08', nextCheckIn: '2027-07-12', sameDay: false },
            { listingId: 'A', checkOut: '2027-07-15', nextCheckIn: null, sameDay: false },
        ]);
    });

    it('mixes website (BST midnight) and imported (UTC midnight) bookings correctly', () => {
        const turnovers = buildTurnovers(
            [stay('A', bst('2027-07-01'), bst('2027-07-04')), stay('A', utc('2027-07-04'), utc('2027-07-06'))],
            '2027-07-01',
            '2027-07-31'
        );
        expect(turnovers[0]).toMatchObject({ checkOut: '2027-07-04', sameDay: true });
    });

    it('keeps properties separate and sorts by date', () => {
        const turnovers = buildTurnovers(
            [stay('B', utc('2027-07-01'), utc('2027-07-03')), stay('A', utc('2027-07-02'), utc('2027-07-05')), stay('A', utc('2027-07-01'), utc('2027-07-03'))],
            '2027-07-01',
            '2027-07-31'
        );
        expect(turnovers.map((t) => `${t.checkOut} ${t.listingId}`)).toEqual(['2027-07-03 A', '2027-07-03 B', '2027-07-05 A']);
        // B's next arrival isn't taken from A
        expect(turnovers.find((t) => t.listingId === 'B')?.nextCheckIn).toBeNull();
    });

    it('merges duplicate check-outs on the same day', () => {
        const turnovers = buildTurnovers(
            [stay('A', utc('2027-07-01'), utc('2027-07-03')), stay('A', utc('2027-07-01'), utc('2027-07-03'))],
            '2027-07-01',
            '2027-07-31'
        );
        expect(turnovers).toHaveLength(1);
    });

    it('only includes check-outs inside the window (inclusive)', () => {
        const turnovers = buildTurnovers(
            [
                stay('A', utc('2027-06-25'), utc('2027-06-30')),
                stay('A', utc('2027-06-28'), utc('2027-07-01')),
                stay('A', utc('2027-07-28'), utc('2027-07-31')),
                stay('A', utc('2027-07-30'), utc('2027-08-01')),
            ],
            '2027-07-01',
            '2027-07-31'
        );
        expect(turnovers.map((t) => t.checkOut)).toEqual(['2027-07-01', '2027-07-31']);
    });

    it('finds the next arrival beyond the window', () => {
        const [t] = buildTurnovers(
            [stay('A', utc('2027-07-28'), utc('2027-07-31')), stay('A', utc('2027-08-10'), utc('2027-08-12'))],
            '2027-07-01',
            '2027-07-31'
        );
        expect(t.nextCheckIn).toBe('2027-08-10');
    });

    it('returns nothing for no reservations', () => {
        expect(buildTurnovers([], '2027-07-01', '2027-07-31')).toEqual([]);
    });
});

describe('refresh cleans', () => {
    it('adds one every 7 days during stays longer than a week', () => {
        const turnovers = buildTurnovers([stay('A', utc('2027-07-01'), utc('2027-07-16'))], '2027-07-01', '2027-07-31');
        expect(turnovers).toEqual([
            { listingId: 'A', checkOut: '2027-07-08', nextCheckIn: null, sameDay: false, kind: 'refresh' },
            { listingId: 'A', checkOut: '2027-07-15', nextCheckIn: null, sameDay: false, kind: 'refresh' },
            { listingId: 'A', checkOut: '2027-07-16', nextCheckIn: null, sameDay: false },
        ]);
    });

    it('has none for a stay of exactly a week, and none on check-out day', () => {
        const turnovers = buildTurnovers([stay('A', utc('2027-07-01'), utc('2027-07-08'))], '2027-07-01', '2027-07-31');
        expect(turnovers.filter((t) => t.kind === 'refresh')).toEqual([]);
    });

    it('keys refreshes apart from check-out cleans', () => {
        expect(turnoverKey({ listingId: 'A', checkOut: '2027-07-08' })).toBe('A|2027-07-08');
        expect(turnoverKey({ listingId: 'A', checkOut: '2027-07-08', kind: 'refresh' })).toBe('A|2027-07-08|refresh');
    });
});

describe('schedule changes', () => {
    const t = (listingId: string, checkOut: string, nextCheckIn: string | null = null): Turnover => ({
        listingId,
        checkOut,
        nextCheckIn,
        sameDay: nextCheckIn === checkOut,
    });

    it('finds added, cancelled and changed cleans', () => {
        const before = [t('A', '2027-07-04', '2027-07-10'), t('A', '2027-07-15'), t('B', '2027-07-05')];
        const after = [t('A', '2027-07-04', '2027-07-04'), t('B', '2027-07-05'), t('B', '2027-07-20')];
        const changes = diffSchedules(before, after);
        expect(changes.added).toEqual([t('B', '2027-07-20')]);
        expect(changes.removed).toEqual([t('A', '2027-07-15')]);
        expect(changes.changed).toEqual([{ before: t('A', '2027-07-04', '2027-07-10'), after: t('A', '2027-07-04', '2027-07-04') }]);
        expect(hasChanges(changes)).toBe(true);
    });

    it('reports nothing when the schedule is the same', () => {
        const schedule = [t('A', '2027-07-04'), t('B', '2027-07-05')];
        expect(hasChanges(diffSchedules(schedule, [...schedule]))).toBe(false);
    });

    it('ignores cleans that have just moved into the past', () => {
        const before = [t('A', '2027-07-01'), t('A', '2027-07-10')];
        const after = [t('A', '2027-07-10')]; // today is the 5th: the 1st is simply over
        expect(hasChanges(scheduleChangesSince(before, after, '2027-07-05'))).toBe(false);
    });

    it('still reports a cancellation later today or after', () => {
        const before = [t('A', '2027-07-05'), t('A', '2027-07-10')];
        const after = [t('A', '2027-07-10')];
        expect(scheduleChangesSince(before, after, '2027-07-05').removed).toEqual([t('A', '2027-07-05')]);
    });
});
