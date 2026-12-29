import { describe, expect, it } from 'vitest';

import { validateManualEntry } from './manualReservation';

const now = new Date('2027-01-10T12:00:00Z');
const ok = (input: Record<string, unknown>) => {
    const result = validateManualEntry(input, now);
    if (!result.ok) throw new Error(result.error);
    return result.entry;
};
const error = (input: Record<string, unknown>) => {
    const result = validateManualEntry(input, now);
    return result.ok ? null : result.error;
};

describe('validateManualEntry', () => {
    it('accepts a block with no price or guest, stored at UTC midnight', () => {
        const entry = ok({ kind: 'blocked', startDate: '2027-02-01', endDate: '2027-02-04', guestName: 'ignored', totalPrice: 99 });
        expect(entry).toEqual({
            source: 'blocked',
            startDate: new Date('2027-02-01T00:00:00Z'),
            endDate: new Date('2027-02-04T00:00:00Z'),
            nights: 3,
            totalPrice: 0,
            guestName: null,
            note: null,
            websiteOnly: false,
        });
    });

    it('accepts a manual booking with a guest, price and note', () => {
        const entry = ok({ kind: 'manual', startDate: '2027-03-01', endDate: '2027-03-02', guestName: '  Sam ', totalPrice: '180', note: ' Paid cash ' });
        expect(entry).toMatchObject({ source: 'manual', nights: 1, totalPrice: 180, guestName: 'Sam', note: 'Paid cash' });
    });

    it('lets the price be left empty on a manual booking', () => {
        expect(ok({ kind: 'manual', startDate: '2027-03-01', endDate: '2027-03-03', guestName: 'Sam', totalPrice: '' }).totalPrice).toBe(0);
    });

    it('allows past dates so earlier stays can be recorded', () => {
        expect(ok({ kind: 'blocked', startDate: '2026-12-01', endDate: '2026-12-03' }).nights).toBe(2);
    });

    it('rejects bad input', () => {
        expect(error({ kind: 'website', startDate: '2027-02-01', endDate: '2027-02-02' })).toMatch(/block the dates or add a booking/);
        expect(error({ kind: 'blocked', startDate: '2027-02-01' })).toMatch(/first and last dates/);
        expect(error({ kind: 'blocked', startDate: '2027-02-01T00:00:00Z', endDate: '2027-02-02' })).toMatch(/first and last dates/);
        expect(error({ kind: 'blocked', startDate: '2027-02-30', endDate: '2027-03-02' })).toMatch(/not valid/);
        expect(error({ kind: 'blocked', startDate: '2027-02-02', endDate: '2027-02-02' })).toMatch(/after the start/);
        expect(error({ kind: 'blocked', startDate: '2027-02-01', endDate: '2028-03-01' })).toMatch(/year or less/);
        expect(error({ kind: 'blocked', startDate: '2031-02-01', endDate: '2031-02-02' })).toMatch(/three years/);
        expect(error({ kind: 'manual', startDate: '2027-02-01', endDate: '2027-02-02', guestName: ' ' })).toMatch(/guest's name/);
        expect(ok({ kind: 'manual', startDate: '2027-02-01', endDate: '2027-02-02', guestName: 'A', totalPrice: '12.50' }).totalPrice).toBe(12.5);
        expect(error({ kind: 'manual', startDate: '2027-02-01', endDate: '2027-02-02', guestName: 'A', totalPrice: '12.505' })).toMatch(/like 450/);
        expect(error({ kind: 'manual', startDate: '2027-02-01', endDate: '2027-02-02', guestName: 'A', totalPrice: -1 })).toMatch(/like 450/);
    });
});
