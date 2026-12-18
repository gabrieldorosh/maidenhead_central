import { beforeEach, describe, expect, it, vi } from 'vitest';

const { findMany } = vi.hoisted(() => ({ findMany: vi.fn() }));
vi.mock('@/app/libs/prismadb', () => ({ default: { reservation: { findMany } } }));

import getReservations from './getReservations';

async function whereFor(params: Parameters<typeof getReservations>[0]) {
    await getReservations(params);
    return findMany.mock.calls.at(-1)![0].where;
}

describe('getReservations', () => {
    beforeEach(() => {
        findMany.mockReset();
        findMany.mockResolvedValue([]);
    });

    it('limits a host to their own listings', async () => {
        expect(await whereFor({ authorId: 'u1' })).toEqual({ listing: { userId: 'u1' } });
        expect(await whereFor({ authorId: 'u1', isAdmin: false })).toEqual({ listing: { userId: 'u1' } });
    });

    it('shows admins reservations for every listing', async () => {
        expect(await whereFor({ authorId: 'u1', isAdmin: true })).toEqual({ listing: {} });
    });

    it('filters a guest by their own user id', async () => {
        expect(await whereFor({ userId: 'g1' })).toEqual({ userId: 'g1' });
    });
});
