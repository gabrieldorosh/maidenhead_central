/* eslint-disable @typescript-eslint/no-explicit-any -- test helper walks a loosely typed Prisma filter */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { findMany } = vi.hoisted(() => ({ findMany: vi.fn() }));
vi.mock('@/app/libs/prismadb', () => ({ default: { listing: { findMany } } }));

import getListings from './getListings';

type Stay = { startDate: Date; endDate: Date };

// Applies the `NOT reservations some OR [...]` filter that getListings builds
// to one reservation, the way MongoDB would.
function blocks(where: any, reservation: Stay): boolean {
    const conditions = where.NOT?.reservations?.some?.OR ?? [];
    return conditions.some((condition: any) =>
        Object.entries(condition).every(([field, op]: [string, any]) => {
            const value = reservation[field as keyof Stay].getTime();
            if (op.lt !== undefined) return value < new Date(op.lt).getTime();
            if (op.lte !== undefined) return value <= new Date(op.lte).getTime();
            if (op.gt !== undefined) return value > new Date(op.gt).getTime();
            if (op.gte !== undefined) return value >= new Date(op.gte).getTime();
            throw new Error(`Unhandled operator in ${field}`);
        })
    );
}

const day = (d: string) => new Date(`${d}T00:00:00.000Z`);

async function whereFor(params: Parameters<typeof getListings>[0]) {
    await getListings(params);
    return findMany.mock.calls.at(-1)![0].where;
}

describe('getListings', () => {
    beforeEach(() => {
        findMany.mockReset();
        findMany.mockResolvedValue([]);
    });

    it('builds numeric filters from search params', async () => {
        const where = await whereFor({ guestCount: 3, roomCount: 2, bathroomCount: 1, category: 'Modern' });
        expect(where).toMatchObject({
            guestCount: { gte: 3 },
            roomCount: { gte: 2 },
            bathroomCount: { gte: 1 },
            category: 'Modern',
        });
    });

    it('has no date filter without both dates', async () => {
        expect((await whereFor({ startDate: day('2027-01-10').toISOString() })).NOT).toBeUndefined();
    });

    describe('date search (search 10th to 15th)', () => {
        const search = { startDate: day('2027-01-10').toISOString(), endDate: day('2027-01-15').toISOString() };

        const cases: [string, Stay, boolean][] = [
            ['booking covering the whole search', { startDate: day('2027-01-08'), endDate: day('2027-01-20') }, true],
            ['booking overlapping the start', { startDate: day('2027-01-08'), endDate: day('2027-01-12') }, true],
            ['booking overlapping the end', { startDate: day('2027-01-13'), endDate: day('2027-01-18') }, true],
            ['booking entirely inside the search', { startDate: day('2027-01-11'), endDate: day('2027-01-13') }, true],
            ['booking checking out on check-in day', { startDate: day('2027-01-05'), endDate: day('2027-01-10') }, false],
            ['booking checking in on check-out day', { startDate: day('2027-01-15'), endDate: day('2027-01-18') }, false],
            ['booking well before', { startDate: day('2027-01-01'), endDate: day('2027-01-03') }, false],
        ];

        it.each(cases)('%s', async (_name, reservation, expected) => {
            expect(blocks(await whereFor(search), reservation)).toBe(expected);
        });

        it('allows a same-day turnover with an imported (UTC midnight) booking in summer', async () => {
            // Guest in BST searches 10-15 July: the browser sends 23:00Z on the 9th
            const summer = { startDate: '2027-07-09T23:00:00.000Z', endDate: '2027-07-14T23:00:00.000Z' };
            const importedCheckingOutOn10th = { startDate: day('2027-07-07'), endDate: day('2027-07-10') };
            const importedCheckingInOn15th = { startDate: day('2027-07-15'), endDate: day('2027-07-17') };
            const importedOn12th = { startDate: day('2027-07-12'), endDate: day('2027-07-13') };
            const where = await whereFor(summer);
            expect(blocks(where, importedCheckingOutOn10th)).toBe(false);
            expect(blocks(where, importedCheckingInOn15th)).toBe(false);
            expect(blocks(where, importedOn12th)).toBe(true);
        });
    });

    it('ignores invalid dates instead of filtering everything out', async () => {
        expect((await whereFor({ startDate: 'not-a-date', endDate: 'nope' })).NOT).toBeUndefined();
    });
});
