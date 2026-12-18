import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ findUnique: vi.fn(), updateMany: vi.fn(), update: vi.fn(), send: vi.fn() }));
vi.mock('./prismadb', () => ({
    default: { bookingRequest: { findUnique: mocks.findUnique, updateMany: mocks.updateMany, update: mocks.update } },
}));
vi.mock('resend', () => ({ Resend: class { emails = { send: mocks.send }; } }));
vi.mock('./notificationEmails.server', () => ({ getNotificationEmails: async (fallback?: string | null) => (fallback ? [fallback] : []) }));

import { encryptDoorCode } from './doorCode';
import { sendCheckInEmailIfDue, sendHostReminderIfDue } from './checkInEmail';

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
});
