import { beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ findUnique: vi.fn(), updateMany: vi.fn(), notifyHosts: vi.fn() }));
vi.mock('./prismadb', () => ({ default: { bookingRequest: { findUnique: mocks.findUnique, updateMany: mocks.updateMany } } }));
vi.mock('./notifyHosts', () => ({ notifyHosts: mocks.notifyHosts }));

import { sendPaymentOverdueNoticeIfDue } from './paymentOverdue';

const request = {
    id: 'r1', status: 'ACCEPTED', paymentStatus: 'AWAITING', paymentDueAt: new Date('2027-03-04T10:00:00Z'),
    guestName: 'Jane <b>', guestEmail: 'jane@example.test', guestPhone: '07700 900123', totalPrice: 427.5, paymentReference: 'MC5DY0315K7',
    startDate: new Date('2027-03-15T00:00:00Z'), endDate: new Date('2027-03-18T00:00:00Z'),
    listing: { title: 'Stonefield Park', user: { email: 'host@example.test' } },
};

beforeEach(() => {
    Object.values(mocks).forEach((m) => m.mockReset());
    mocks.findUnique.mockResolvedValue(request);
    mocks.updateMany.mockResolvedValue({ count: 1 });
    mocks.notifyHosts.mockResolvedValue(true);
});

it('waits until the due day is over, then tells the hosts without cancelling anything', async () => {
    expect(await sendPaymentOverdueNoticeIfDue('r1', new Date('2027-03-04T20:00:00Z'))).toBe(false);
    expect(await sendPaymentOverdueNoticeIfDue('r1', new Date('2027-03-05T07:00:00Z'))).toBe(true);
    const html = mocks.notifyHosts.mock.calls[0][1];
    expect(html).toContain('MC5DY0315K7');
    expect(html).toContain('£427.50');
    expect(html).not.toContain('Jane <b>');
    for (const [{ data }] of mocks.updateMany.mock.calls) expect(data).not.toHaveProperty('status');
});

it('says it once, and tries again if the email failed', async () => {
    const now = new Date('2027-03-05T07:00:00Z');
    mocks.notifyHosts.mockResolvedValue(false);
    expect(await sendPaymentOverdueNoticeIfDue('r1', now)).toBe(false);
    expect(mocks.updateMany.mock.calls[1][0].data).toEqual({ paymentOverdueNoticeAt: null });
    mocks.findUnique.mockResolvedValue({ ...request, paymentOverdueNoticeAt: now });
    expect(await sendPaymentOverdueNoticeIfDue('r1', now)).toBe(false);
    expect(mocks.notifyHosts).toHaveBeenCalledTimes(1);
});
