import { describe, expect, it } from 'vitest';

import { AnsweredRequest, isPractice, replyTimeSentence } from './replyTime';

const now = new Date('2027-03-10T12:00:00Z');
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3600_000);
const answered = (hours: number): AnsweredRequest => ({ status: 'ACCEPTED', createdAt: hoursAgo(200), answeredAt: hoursAgo(200 - hours) });
const say = (requests: AnsweredRequest[]) => replyTimeSentence(requests, now);
const AIM = 'We aim to reply within a day.';

describe('replyTimeSentence', () => {
    it('gives no figure until five requests have been answered', () => {
        expect(say([])).toBe(AIM);
        expect(say([1, 1, 1, 1].map(answered))).toBe(AIM);
        expect(say([1, 1, 1, 1, 1].map(answered))).toBe('We usually answer booking requests within an hour.');
    });

    it('gives a time that four in five requests met', () => {
        expect(say([0.5, 1, 2, 2.5, 60].map(answered))).toBe('We usually answer booking requests within 3 hours.');
        expect(say([0.5, 1, 2, 20, 60].map(answered))).toBe('We usually answer booking requests within a day.');
        expect(say([1, 1, 1, 90, 90].map(answered))).toBe('We reply as soon as we can.');
    });

    it('counts a request left waiting for over a day, but not a new one', () => {
        const quick = [1, 1, 1, 1].map(answered);
        expect(say([...quick, { status: 'PENDING', createdAt: hoursAgo(2) }])).toBe(AIM);
        const left: AnsweredRequest = { status: 'PENDING', createdAt: hoursAgo(100) };
        expect(say([...quick, left, left])).toBe('We reply as soon as we can.');
    });

    it('uses the first answer when a booking is cancelled later', () => {
        const cancelled: AnsweredRequest = { ...answered(2), status: 'CANCELLED', decidedAt: hoursAgo(1) };
        expect(say(Array(5).fill(cancelled))).toBe('We usually answer booking requests within 3 hours.');
        // An older one, whose first answer wasn't kept
        expect(say(Array(5).fill({ ...cancelled, answeredAt: null }))).toBe(AIM);
        expect(say(Array(5).fill({ status: 'DECLINED', createdAt: hoursAgo(9), decidedAt: hoursAgo(4) }))).toBe('We usually answer booking requests within 6 hours.');
    });

    it('goes by the latest twenty', () => {
        expect(say([...Array(20).fill(answered(1)), ...Array(30).fill(answered(100))])).toBe('We usually answer booking requests within an hour.');
    });
});

describe('isPractice', () => {
    const team = new Set(['host@example.test']);
    it("spots the team's own email addresses", () => {
        expect(isPractice({ guestEmail: 'Host@Example.test' }, team)).toBe(true);
        expect(isPractice({ guestEmail: 'guest@example.test' }, team)).toBe(false);
    });
    it('lets a host say otherwise', () => {
        expect(isPractice({ guestEmail: 'host@example.test', practice: false }, team)).toBe(false);
        expect(isPractice({ guestEmail: 'guest@example.test', practice: true }, team)).toBe(true);
    });
});
