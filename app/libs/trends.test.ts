import { describe, expect, it } from 'vitest';

import { averageByWeekday, biggestMove, rowChange, weekAverage, withBefore } from './trends';

describe('rowChange', () => {
    it('only calls it a change when there was enough before', () => {
        expect(rowChange({ label: 'a', count: 15, before: 10 })).toBe(0.5);
        expect(rowChange({ label: 'a', count: 2, before: 1 })).toBeNull();
        expect(rowChange({ label: 'a', count: 6, before: 0 })).toBe('new');
        expect(rowChange({ label: 'a', count: 6 })).toBeNull();
    });
});

describe('withBefore', () => {
    const rows = [{ label: 'Google', count: 8 }, { label: 'Bing', count: 2 }];

    it('matches names, and keeps ones that dropped to nothing', () => {
        expect(withBefore(rows, [{ label: 'Google', count: 4 }, { label: 'Facebook', count: 9 }, { label: 'Yahoo', count: 1 }])).toEqual([
            { label: 'Google', count: 8, before: 4 }, { label: 'Bing', count: 2, before: 0 }, { label: 'Facebook', count: 0, before: 9 },
        ]);
    });

    it('leaves rows alone with nothing to compare', () => {
        expect(withBefore(rows, null)).toEqual(rows);
        expect(withBefore(rows, [])).toEqual(rows);
    });
});

describe('weekAverage', () => {
    it('averages seven days, starting with the ones before', () => {
        expect(weekAverage([7, 7], [99, 0, 0, 0, 0, 0, 0])).toEqual([1, 2]);
        expect(weekAverage([4, 2])).toEqual([4, 3]);
    });
});

describe('averageByWeekday', () => {
    it('goes from Monday to Sunday', () => {
        const rows = averageByWeekday(['2027-03-01', '2027-03-07', '2027-03-08'], [4, 9, 7]); // Monday, Sunday, Monday
        expect(rows.map((row) => row.count)).toEqual([5.5, 0, 0, 0, 0, 0, 9]);
        expect(rows[0].label).toBe('Monday');
    });
});

describe('biggestMove', () => {
    const rows = [{ label: 'a', count: 20, before: 10 }, { label: 'b', count: 30, before: 5 }, { label: 'c', count: 2, before: 12 }, { label: 'd', count: 105, before: 100 }];

    it('finds the furthest up and down, and ignores small moves', () => {
        expect(biggestMove(rows, 1)?.label).toBe('b');
        expect(biggestMove(rows, -1)?.label).toBe('c');
        expect(biggestMove([rows[3]], 1)).toBeNull();
    });
});
