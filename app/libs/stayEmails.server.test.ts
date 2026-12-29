import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ findUnique: vi.fn(), updateMany: vi.fn(), update: vi.fn(), send: vi.fn(), cancel: vi.fn(async (): Promise<{ error: unknown }> => ({ error: null })) }));
vi.mock('./prismadb', () => ({ default: { bookingRequest: { findUnique: mocks.findUnique, updateMany: mocks.updateMany, update: mocks.update } } }));
vi.mock('@/app/libs/mailer', () => ({ createMailer: () => ({ emails: { send: mocks.send, cancel: mocks.cancel } }) }));
vi.mock('./notificationEmails.server', () => ({ getNotificationEmails: async () => ['hosts@example.test'] }));

import { cancelScheduledStayEmail, sendStayEmailIfDue } from './stayEmails.server';

const request = {
    id: 'r1',
    status: 'ACCEPTED',
    paymentStatus: 'PAID',
    guestName: 'Jane',
    guestEmail: 'jane@example.test',
    startDate: new Date('2027-01-20T00:00:00Z'),
    endDate: new Date('2027-01-23T00:00:00Z'),
    receiptSentAt: new Date('2027-01-02T10:00:00Z'),
    paymentReference: 'MC-6ES-0120-AB',
    listing: {
        title: 'Stonefield Park',
        user: { email: 'host@example.test' },
        guestInfo: {
            address: '8 Test Park', checkInTime: '16:00', checkOutTime: '10:00', arrivalInstructions: 'Key safe by the door',
            houseRules: 'No smoking', wifiName: 'net', wifiPassword: 'secret-wifi', checkoutNotes: 'Empty the fridge', thankYouNote: null,
        },
    },
};

describe('sendStayEmailIfDue', () => {
    beforeEach(() => {
        vi.stubEnv('NEXTAUTH_SECRET', 'test');
        Object.values(mocks).forEach((m) => m.mockClear());
        mocks.findUnique.mockImplementation(async () => request);
        mocks.updateMany.mockImplementation(async () => ({ count: 1 }));
        mocks.send.mockImplementation(async () => ({ error: null }));
    });

    it('sends the pre-arrival guide (no Wi-Fi) once it is due, replies going to the hosts', async () => {
        expect(await sendStayEmailIfDue('pre-arrival', 'r1', new Date('2027-01-12T09:15:00Z'))).toBe(true);
        expect(mocks.updateMany.mock.calls[0][0].data).toEqual({ preArrivalSentAt: expect.any(Date) });
        const email = mocks.send.mock.calls[0][0];
        expect(email.to).toEqual(['jane@example.test']);
        expect(email.replyTo).toEqual(['hosts@example.test']);
        expect(email.html).toContain('8 Test Park');
        expect(email.html).toContain('Key safe by the door');
        expect(email.html).not.toContain('secret-wifi');
    });

    it('sends the checkout reminder with the home’s notes and the book-direct offer', async () => {
        expect(await sendStayEmailIfDue('checkout-reminder', 'r1', new Date('2027-01-22T18:05:00Z'))).toBe(true);
        const email = mocks.send.mock.calls[0][0];
        expect(email.subject).toContain('Check-out tomorrow');
        expect(email.html).toContain('Empty the fridge');
        expect(email.html).toContain('5% off every stay');
    });

    it('does nothing when not due or already claimed', async () => {
        expect(await sendStayEmailIfDue('thank-you', 'r1', new Date('2027-01-22T18:05:00Z'))).toBe(false);
        mocks.updateMany.mockImplementationOnce(async () => ({ count: 0 }));
        expect(await sendStayEmailIfDue('thank-you', 'r1', new Date('2027-01-23T11:00:00Z'))).toBe(false);
        expect(mocks.send).not.toHaveBeenCalled();
    });

    it('releases the claim if the email fails, so the next run retries', async () => {
        mocks.send.mockImplementationOnce(async () => ({ error: { message: 'down' } }));
        expect(await sendStayEmailIfDue('thank-you', 'r1', new Date('2027-01-23T11:00:00Z'))).toBe(false);
        expect(mocks.updateMany.mock.calls[1][0].data).toEqual({ thankYouSentAt: null });
    });
});

describe('a stay email queued for later today', () => {
    const morning = new Date('2027-01-22T09:00:00Z');

    beforeEach(() => {
        Object.values(mocks).forEach((m) => m.mockClear());
        mocks.findUnique.mockImplementation(async () => request);
        mocks.updateMany.mockImplementation(async () => ({ count: 1 }));
        mocks.send.mockImplementation(async () => ({ data: { id: 'e1' }, error: null }));
    });

    it('is remembered, so it can be stopped', async () => {
        expect(await sendStayEmailIfDue('checkout-reminder', 'r1', morning)).toBe(true);
        const goesAt = mocks.send.mock.calls[0][0].scheduledAt;
        expect(mocks.update).toHaveBeenCalledWith({
            where: { id: 'r1' }, data: { stayEmailScheduledFor: new Date(goesAt), stayEmailScheduledId: 'e1' },
        });
    });

    it('is stopped if it has not gone yet, and never holds up a cancellation', async () => {
        const queued = { stayEmailScheduledFor: new Date('2027-01-22T18:00:00Z'), stayEmailScheduledId: 'e1' };
        await cancelScheduledStayEmail(queued, morning);
        expect(mocks.cancel).toHaveBeenCalledWith('e1');
        await cancelScheduledStayEmail(queued, new Date('2027-01-22T18:01:00Z'));
        await cancelScheduledStayEmail({}, morning);
        expect(mocks.cancel).toHaveBeenCalledTimes(1);
        mocks.cancel.mockImplementationOnce(async () => ({ error: { message: 'down' } }));
        await expect(cancelScheduledStayEmail(queued, morning)).resolves.toBeUndefined();
    });
});
