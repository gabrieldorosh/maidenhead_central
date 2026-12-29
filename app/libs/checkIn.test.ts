import { describe, expect, it } from 'vitest';

import { checkInEmailBlocker, CheckInState, isCheckInEmailDue, isHostReminderDue, parseClockTime, sendTimeFor } from './checkIn';
import { ukDateKey } from './ukTime';

// A summer website booking: browser local midnights (BST) for 20-23 July
const base: CheckInState = {
    status: 'ACCEPTED',
    startDate: new Date('2027-07-19T23:00:00Z'),
    endDate: new Date('2027-07-22T23:00:00Z'),
    paymentStatus: 'PAID',
    doorCodeEncrypted: 'v1:x:y:z',
    checkInEmailSentAt: null,
    hostReminderSentAt: null,
};
const at = (iso: string) => new Date(iso);
const onCheckInDay = at('2027-07-20T14:00:00Z'); // 15:00 BST, after the default 14:30 send time

describe('ukDateKey', () => {
    it('reads the UK calendar day', () => {
        expect(ukDateKey(at('2027-07-19T23:00:00Z'))).toBe('2027-07-20');
        expect(ukDateKey(at('2027-12-20T00:00:00Z'))).toBe('2027-12-20');
        expect(ukDateKey(at('2027-12-19T23:59:00Z'))).toBe('2027-12-19');
    });
});

describe('send time', () => {
    it('is 30 minutes before the check-in time', () => {
        expect(sendTimeFor('16:00')).toBe('15:30');
        expect(sendTimeFor('4pm')).toBe('15:30');
        expect(sendTimeFor('15.15')).toBe('14:45');
        expect(sendTimeFor(null)).toBe('14:30'); // default 15:00
        expect(sendTimeFor('nonsense')).toBe('14:30');
        expect(sendTimeFor('00:10')).toBe('00:00');
    });

    it('reads clock times', () => {
        expect(parseClockTime('12am')).toBe(0);
        expect(parseClockTime('12pm')).toBe(720);
        expect(parseClockTime('25:00')).toBeNull();
    });

    it('waits until 30 minutes before check-in on the day (UK time)', () => {
        const opts = { checkInTime: '16:00' };
        expect(checkInEmailBlocker(base, at('2027-07-20T14:29:00Z'), opts)).toBe('too-early'); // 15:29 BST
        expect(checkInEmailBlocker(base, at('2027-07-20T14:30:00Z'), opts)).toBeNull(); // 15:30 BST
        expect(checkInEmailBlocker(base, at('2027-07-21T08:00:00Z'), opts)).toBeNull(); // next day, late payment
    });

    it('lets the host send it any time on the day', () => {
        expect(checkInEmailBlocker(base, at('2027-07-20T06:00:00Z'), { checkInTime: '16:00', anyTimeOnTheDay: true })).toBeNull();
        expect(checkInEmailBlocker(base, at('2027-07-19T20:00:00Z'), { anyTimeOnTheDay: true })).toBe('too-early');
    });
});

describe('check-in email', () => {
    it('is due on check-in day when paid and a code is set', () => {
        expect(isCheckInEmailDue(base, onCheckInDay)).toBe(true);
    });

    it('is not sent the day before', () => {
        expect(checkInEmailBlocker(base, at('2027-07-19T20:00:00Z'))).toBe('too-early');
    });

    it('waits for payment, even on the day', () => {
        expect(checkInEmailBlocker({ ...base, paymentStatus: 'AWAITING' }, onCheckInDay)).toBe('not-paid');
        expect(checkInEmailBlocker({ ...base, paymentStatus: null }, onCheckInDay)).toBe('not-paid');
    });

    it('waits for a door code', () => {
        expect(checkInEmailBlocker({ ...base, doorCodeEncrypted: null }, onCheckInDay)).toBe('no-door-code');
    });

    it('goes out later in the stay if payment arrives late', () => {
        expect(isCheckInEmailDue(base, at('2027-07-21T15:00:00Z'))).toBe(true);
    });

    it('is not sent once the stay has ended', () => {
        expect(checkInEmailBlocker(base, at('2027-07-22T23:00:00Z'))).toBe('stay-over');
    });

    it('is only sent once', () => {
        expect(checkInEmailBlocker({ ...base, checkInEmailSentAt: onCheckInDay }, onCheckInDay)).toBe('already-sent');
    });

    it.each(['PENDING', 'DECLINED', 'CANCELLED'])('is never sent for %s requests', (status) => {
        expect(checkInEmailBlocker({ ...base, status }, onCheckInDay)).toBe('not-accepted');
    });

    it('works for UTC-midnight dates in winter too', () => {
        const winter = { ...base, startDate: at('2027-12-20T00:00:00Z'), endDate: at('2027-12-23T00:00:00Z') };
        expect(checkInEmailBlocker(winter, at('2027-12-19T23:30:00Z'))).toBe('too-early');
        expect(isCheckInEmailDue(winter, at('2027-12-20T14:30:00Z'))).toBe(true); // 14:30 GMT
    });
});

describe('host lockbox reminder', () => {
    it('is due from the day before check-in', () => {
        expect(isHostReminderDue(base, at('2027-07-18T22:00:00Z'))).toBe(false); // 23:00 BST on the 18th
        expect(isHostReminderDue(base, at('2027-07-19T06:00:00Z'))).toBe(true);
        expect(isHostReminderDue(base, onCheckInDay)).toBe(true);
    });

    it('is sent even before payment or a code (that is what it warns about)', () => {
        expect(isHostReminderDue({ ...base, paymentStatus: 'AWAITING', doorCodeEncrypted: null }, at('2027-07-19T06:00:00Z'))).toBe(true);
    });

    it('is only sent once, and not after the stay or for other statuses', () => {
        expect(isHostReminderDue({ ...base, hostReminderSentAt: onCheckInDay }, onCheckInDay)).toBe(false);
        expect(isHostReminderDue(base, at('2027-07-23T06:00:00Z'))).toBe(false);
        expect(isHostReminderDue({ ...base, status: 'CANCELLED' }, onCheckInDay)).toBe(false);
    });

    it('handles month boundaries', () => {
        const firstOfMonth = { ...base, startDate: at('2027-08-01T00:00:00Z'), endDate: at('2027-08-03T00:00:00Z') };
        expect(isHostReminderDue(firstOfMonth, at('2027-07-31T08:00:00Z'))).toBe(true);
        expect(isHostReminderDue(firstOfMonth, at('2027-07-30T08:00:00Z'))).toBe(false);
    });
});
