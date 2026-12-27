import { describe, expect, it } from 'vitest';

import { acceptedShare, computeRequestStats, StatsRequest } from './requestStats';

const request = (over: Partial<StatsRequest>): StatsRequest => ({
    listingId: 'a', status: 'PENDING', paymentStatus: null, createdAt: '2027-03-10T12:00:00Z', ...over,
});

describe('computeRequestStats', () => {
    it('counts each request once by what happened to it', () => {
        const { months, totals } = computeRequestStats(2027, ['a'], [
            request({}),
            request({ status: 'ACCEPTED', paymentStatus: 'AWAITING' }),
            request({ status: 'CANCELLED', paymentStatus: 'PAID' }), // accepted, then cancelled
            request({ status: 'CANCELLED' }), // cancelled before an answer
            request({ status: 'DECLINED' }),
        ]);
        expect(months[2]).toEqual({ total: 5, accepted: 2, waiting: 1, notAccepted: 2 });
        expect(totals).toEqual(months[2]);
        expect(acceptedShare(totals)).toBe(0.5);
    });

    it('goes by the UK date', () => {
        const { months, totals } = computeRequestStats(2027, ['a'], [
            request({ createdAt: '2027-05-31T23:30:00Z' }), // 1 June in the UK
            request({ createdAt: '2026-12-31T23:30:00Z' }),
            request({ createdAt: '2028-01-01T00:00:00Z' }),
        ]);
        expect(months[5].total).toBe(1);
        expect(totals.total).toBe(1);
    });

    it('keeps every home to compare when one is picked', () => {
        const { totals, byHome } = computeRequestStats(2027, ['a'], [request({}), request({ listingId: 'b' }), request({ listingId: 'b' })]);
        expect(totals.total).toBe(1);
        expect(byHome.b.total).toBe(2);
    });

    it('has no accepted share until something is answered', () => {
        expect(acceptedShare(computeRequestStats(2027, ['a'], [request({})]).totals)).toBeNull();
    });
});
