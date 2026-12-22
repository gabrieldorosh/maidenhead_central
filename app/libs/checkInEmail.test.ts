import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ findFirst: vi.fn(), cancel: vi.fn(), get: vi.fn(), notifyHosts: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn(), update: vi.fn(), send: vi.fn() }));
vi.mock('./prismadb', () => ({
    default: { bookingRequest: { findFirst: mocks.findFirst, findUnique: mocks.findUnique, updateMany: mocks.updateMany, update: mocks.update } },
}));
vi.mock('resend', () => ({ Resend: class { emails = { send: mocks.send, cancel: mocks.cancel, get: mocks.get }; } }));
vi.mock('./notifyHosts', () => ({ notifyHosts: mocks.notifyHosts }));
vi.mock('./notificationEmails.server', () => ({ getNotificationEmails: async (fallback?: string | null) => (fallback ? [fallback] : []) }));

import { encryptDoorCode } from './doorCode';
import { cancelScheduledCheckInEmail, sendCheckInEmailIfDue, sendHostReminderIfDue, sendNoDoorCodeAlertIfDue } from './checkInEmail';

const SECRET = 'unit-test-door-code-secret';
const now = new Date('2027-07-20T14:00:00Z'); // check-in day, 15:00 BST (after the default 14:30 send time)

// As stored by Prisma on MongoDB: optional fields never written are simply absent
function bookingRequest() {
    return {
        id: 'r1',
        status: 'ACCEPTED',
        paymentStatus: 'PAID',
        guestName: 'Jane',
        guestEmail: 'jane@example.test',
        startDate: new Date('2027-07-20T00:00:00Z'),
        endDate: new Date('2027-07-23T00:00:00Z'),
        doorCodeEncrypted: encryptDoorCode('4826', SECRET),
        paymentReference: 'MC-7K3P9Q',
        listing: { title: 'Stonefield Park', guestInfo: null, user: { email: 'host@example.test' } },
    };
}

// A claim must match bookings where the "sent" field is null or missing
const claimFilter = (field: string) => ({ id: 'r1', OR: [{ [field]: null }, { [field]: { isSet: false } }] });

describe('check-in day emails', () => {
    beforeEach(() => {
        vi.stubEnv('DOOR_CODE_SECRET', SECRET);
        Object.values(mocks).forEach((m) => m.mockClear());
        mocks.findUnique.mockImplementation(async () => bookingRequest());
        mocks.updateMany.mockImplementation(async () => ({ count: 1 }));
        mocks.findFirst.mockImplementation(async () => null);
        mocks.cancel.mockImplementation(async () => ({ data: {}, error: null }));
        mocks.notifyHosts.mockImplementation(async () => true);
        mocks.send.mockImplementation(async () => ({ data: { id: 'e' }, error: null }));
    });

    it('claims the check-in email for bookings with no checkInEmailSentAt field', async () => {
        expect(await sendCheckInEmailIfDue('r1', { now })).toEqual({ sent: true });
        expect(mocks.updateMany.mock.calls[0][0]).toEqual({ where: claimFilter('checkInEmailSentAt'), data: { checkInEmailSentAt: now } });
        expect(mocks.send.mock.calls[0][0].html).toContain('4826');
    });

    it('claims the host reminder the same way', async () => {
        expect(await sendHostReminderIfDue('r1', now)).toBe(true);
        expect(mocks.updateMany.mock.calls[0][0]).toEqual({ where: claimFilter('hostReminderSentAt'), data: { hostReminderSentAt: now } });
    });

    it('does not send when another run already claimed it', async () => {
        mocks.updateMany.mockImplementation(async () => ({ count: 0 }));
        expect(await sendCheckInEmailIfDue('r1', { now })).toEqual({ sent: false, reason: 'already-sent' });
        expect(await sendHostReminderIfDue('r1', now)).toBe(false);
        expect(mocks.send).not.toHaveBeenCalled();
    });

    describe('queued with Resend earlier on the day', () => {
        const morning = new Date('2027-07-20T06:00:00Z');
        const sendAt = new Date('2027-07-20T13:30:00Z'); // 14:30 BST
        const cleared = { checkInEmailScheduledFor: null, checkInEmailScheduledId: null };
        const queued = { checkInEmailScheduledFor: sendAt, checkInEmailScheduledId: 'e' };

        it('is handed over once, to send 30 minutes before check-in UK time', async () => {
            expect(await sendCheckInEmailIfDue('r1', { now: morning })).toEqual({ sent: false, reason: 'scheduled' });
            expect(mocks.send.mock.calls[0][0].scheduledAt).toBe(sendAt.toISOString());
            expect(mocks.update).toHaveBeenCalledWith({ where: { id: 'r1' }, data: { checkInEmailScheduledId: 'e' } });

            mocks.findUnique.mockImplementation(async () => ({ ...bookingRequest(), ...queued }));
            expect(await sendCheckInEmailIfDue('r1', { now: morning })).toEqual({ sent: false, reason: 'scheduled' });
            expect(mocks.send).toHaveBeenCalledTimes(1);
        });

        it('is not queued the day before, or unpaid', async () => {
            expect(await sendCheckInEmailIfDue('r1', { now: new Date('2027-07-19T06:00:00Z') })).toEqual({ sent: false, reason: 'too-early' });
            mocks.findUnique.mockImplementation(async () => ({ ...bookingRequest(), paymentStatus: 'AWAITING' }));
            expect(await sendCheckInEmailIfDue('r1', { now: morning })).toEqual({ sent: false, reason: 'not-paid' });
            expect(mocks.send).not.toHaveBeenCalled();
        });

        it('is tried again later if Resend refuses it', async () => {
            vi.spyOn(console, 'error').mockImplementation(() => {});
            mocks.send.mockImplementation(async () => ({ data: null, error: { message: 'no' } }));
            expect(await sendCheckInEmailIfDue('r1', { now: morning })).toEqual({ sent: false, reason: 'email-failed' });
            expect(mocks.update).toHaveBeenCalledWith({ where: { id: 'r1' }, data: cleared });
        });

        it('counts as sent afterwards, but is sent directly if Resend failed', async () => {
            mocks.findUnique.mockImplementation(async () => ({ ...bookingRequest(), ...queued }));
            mocks.get.mockImplementation(async () => ({ data: { last_event: 'delivered' } }));
            expect(await sendCheckInEmailIfDue('r1', { now })).toEqual({ sent: false, reason: 'already-sent' });
            expect(mocks.send).not.toHaveBeenCalled();

            mocks.get.mockImplementation(async () => ({ data: { last_event: 'failed' } }));
            expect(await sendCheckInEmailIfDue('r1', { now })).toEqual({ sent: true });
            expect(mocks.send.mock.calls[0][0].scheduledAt).toBeUndefined();
        });

        it('can be stopped, and tells the hosts if it cannot', async () => {
            expect(await cancelScheduledCheckInEmail({ ...queued, id: 'r1', guestName: 'Jane' }, morning)).toBe(true);
            expect(mocks.cancel).toHaveBeenCalledWith('e');
            expect(mocks.update).toHaveBeenCalledWith({ where: { id: 'r1' }, data: cleared });

            vi.spyOn(console, 'error').mockImplementation(() => {});
            mocks.cancel.mockImplementation(async () => ({ data: null, error: { message: 'no' } }));
            expect(await cancelScheduledCheckInEmail({ ...queued, id: 'r1', guestName: 'Jane' }, morning)).toBe(false);
            expect(mocks.notifyHosts).toHaveBeenCalledTimes(1);
        });
    });

    it('uses the last guest’s code when none is set, and says so to the host', async () => {
        mocks.findUnique.mockImplementation(async () => ({ ...bookingRequest(), listingId: 'l1', doorCodeEncrypted: undefined }));
        mocks.findFirst.mockImplementation(async () => ({ doorCodeEncrypted: encryptDoorCode('1357', SECRET) }));
        expect(await sendCheckInEmailIfDue('r1', { now })).toEqual({ sent: true });
        expect(mocks.send.mock.calls[0][0].html).toContain('1357');
        expect(mocks.findFirst.mock.calls[0][0].where).toMatchObject({ listingId: 'l1', status: 'ACCEPTED', startDate: { lt: bookingRequest().startDate } });
        await sendHostReminderIfDue('r1', now);
        expect(mocks.send.mock.calls[1][0].html).toContain('No new code is set');
        expect(await sendNoDoorCodeAlertIfDue('r1', now)).toBe(false);
    });

    it('alerts the hosts on the day when there is no code at all', async () => {
        mocks.findUnique.mockImplementation(async () => ({ ...bookingRequest(), doorCodeEncrypted: undefined }));
        expect(await sendNoDoorCodeAlertIfDue('r1', new Date('2027-07-19T10:00:00Z'))).toBe(false);
        expect(await sendNoDoorCodeAlertIfDue('r1', now)).toBe(true);
        expect(mocks.notifyHosts).toHaveBeenCalledTimes(1);
    });
});
