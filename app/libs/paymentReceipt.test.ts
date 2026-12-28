import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ findUnique: vi.fn(), updateMany: vi.fn(), send: vi.fn() }));
vi.mock('./prismadb', () => ({ default: { bookingRequest: { findUnique: mocks.findUnique, updateMany: mocks.updateMany } } }));
vi.mock('resend', () => ({ Resend: class { emails = { send: mocks.send }; } }));
vi.mock('./notificationEmails.server', () => ({ getNotificationEmails: async (fallback?: string | null) => (fallback ? [fallback] : []) }));

import { sendPaymentReceipt } from './paymentReceipt';

const now = new Date('2027-07-05T10:00:00Z');
const request = {
    id: 'r1',
    status: 'ACCEPTED',
    paymentStatus: 'PAID',
    paidAt: now,
    receiptSentAt: null,
    guestName: 'Jane',
    guestEmail: 'jane@example.test',
    startDate: new Date('2027-07-20T00:00:00Z'),
    endDate: new Date('2027-07-23T00:00:00Z'),
    nights: 3,
    guestCount: 2,
    totalPrice: 450,
    paymentReference: 'MC-7K3P9Q',
    listing: { title: 'Stonefield Park', guestInfo: { address: '1 Test Road\nMaidenhead SL6 1AA', checkInTime: '16:00', checkOutTime: '10:00', arrivalInstructions: null, houseRules: 'No parties' }, user: { email: 'host@example.test' } },
};

describe('sendPaymentReceipt', () => {
    beforeEach(() => {
        Object.values(mocks).forEach((m) => m.mockClear());
        mocks.findUnique.mockImplementation(async () => request);
        mocks.updateMany.mockImplementation(async () => ({ count: 1 }));
        mocks.send.mockImplementation(async () => ({ data: { id: 'e1' }, error: null }));
    });

    it('claims the send, then emails the guest with the host as reply-to', async () => {
        expect(await sendPaymentReceipt('r1', now)).toEqual({ sent: true });
        expect(mocks.updateMany).toHaveBeenCalledWith({
            where: { id: 'r1', OR: [{ receiptSentAt: null }, { receiptSentAt: { isSet: false } }] },
            data: { receiptSentAt: now },
        });
        const email = mocks.send.mock.calls[0][0];
        expect(email.to).toEqual(['jane@example.test']);
        expect(email.replyTo).toEqual(['host@example.test']);
        expect(email.subject).toBe('Payment received - Stonefield Park');
        expect(email.html).toContain('£450');
        // The address and times go with the receipt; the door code doesn't
        expect(email.html).toContain('1 Test Road<br>Maidenhead SL6 1AA');
        expect(email.html).toContain('from\u00a016:00');
        expect(email.html).toContain('No parties');
        expect(email.html).not.toMatch(/lockbox code/i);
    });

    it('sends only once per booking', async () => {
        mocks.findUnique.mockImplementation(async () => ({ ...request, receiptSentAt: now }));
        expect(await sendPaymentReceipt('r1', now)).toEqual({ sent: false, reason: 'already-sent' });
        expect(mocks.send).not.toHaveBeenCalled();
    });

    it('loses the race gracefully when another click claimed it', async () => {
        mocks.updateMany.mockImplementation(async () => ({ count: 0 }));
        expect(await sendPaymentReceipt('r1', now)).toEqual({ sent: false, reason: 'already-sent' });
        expect(mocks.send).not.toHaveBeenCalled();
    });

    it('does nothing for unpaid or cancelled bookings', async () => {
        mocks.findUnique.mockImplementation(async () => ({ ...request, paymentStatus: 'AWAITING' }));
        expect(await sendPaymentReceipt('r1', now)).toEqual({ sent: false, reason: 'not-paid' });
        mocks.findUnique.mockImplementation(async () => ({ ...request, status: 'CANCELLED' }));
        expect(await sendPaymentReceipt('r1', now)).toEqual({ sent: false, reason: 'not-paid' });
        expect(mocks.updateMany).not.toHaveBeenCalled();
    });

    it('releases the claim when the email fails, so it can be retried', async () => {
        mocks.send.mockImplementation(async () => ({ data: null, error: { message: 'boom' } }));
        expect(await sendPaymentReceipt('r1', now)).toEqual({ sent: false, reason: 'email-failed' });
        expect(mocks.updateMany).toHaveBeenLastCalledWith({ where: { id: 'r1', receiptSentAt: now }, data: { receiptSentAt: null } });
    });
});
