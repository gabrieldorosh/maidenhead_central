import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn(), updateMany: vi.fn(), notifyHosts: vi.fn(), fetch: vi.fn() }));
vi.mock('./prismadb', () => ({
    default: {
        bookingRequest: { findUnique: mocks.findUnique, findFirst: mocks.findFirst, findMany: mocks.findMany, update: mocks.update, updateMany: mocks.updateMany },
        siteSettings: { findUnique: async () => null },
    },
}));
vi.mock('./notifyHosts', () => ({ notifyHosts: mocks.notifyHosts }));

import { checkTextsArrived, doorCodeText, sendCheckInTextIfDue } from './checkInText';
import { encryptDoorCode } from './doorCode';
import { getSmsWorksConfig, TEXT_SENDER, textsOn, ukMobile } from './smsWorks';

const SECRET = 'unit-test-door-code-secret';
const due = new Date('2027-07-20T13:30:00Z'); // 14:30 BST, half an hour before a 3pm check-in
const later = (minutes: number) => new Date(due.getTime() + minutes * 60_000);

const booking = (over = {}) => ({
    id: 'r1', status: 'ACCEPTED', paymentStatus: 'PAID', guestName: 'Jane', guestPhone: '07700 900123',
    startDate: new Date('2027-07-20T00:00:00Z'), endDate: new Date('2027-07-23T00:00:00Z'),
    doorCodeEncrypted: encryptDoorCode('4826', SECRET),
    listing: { title: 'Stonefield Park', guestInfo: { checkInTime: '15:00' }, user: { email: 'host@example.test' } },
    ...over,
});
const answer = (status: number, body: object) => ({ ok: status < 400, status, json: async () => body });

beforeEach(() => {
    Object.values(mocks).forEach((mock) => mock.mockReset());
    vi.stubEnv('DOOR_CODE_SECRET', SECRET);
    vi.stubEnv('SMS_WORKS_TOKEN', 'token');
    vi.stubGlobal('fetch', mocks.fetch);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.findUnique.mockImplementation(async () => booking());
    mocks.updateMany.mockImplementation(async () => ({ count: 1 }));
    mocks.notifyHosts.mockImplementation(async () => true);
    mocks.fetch.mockImplementation(async () => answer(201, { messageid: 'm1', status: 'SENT' }));
});

describe('the text', () => {
    const text = { home: 'Stonefield Park', code: '1234', checkInTime: '15:00', today: true, phone: '07700 900123' };

    it('fits in one text, with the number to ring', () => {
        expect(doorCodeText(text)).toBe("Maidenhead Central: your door code for Stonefield Park is 1234. Check-in is from 3pm today. Any problems, call 07700 900123. You can't reply to this text.");
        expect(doorCodeText(text).length).toBeLessThanOrEqual(160);
    });

    it('leaves out what it does not know, and "today" after the first day', () => {
        expect(doorCodeText({ ...text, phone: null })).toContain('reply to our check-in email');
        expect(doorCodeText({ ...text, today: false })).not.toContain('today');
        expect(doorCodeText({ ...text, checkInTime: null })).not.toContain('Check-in is');
    });

    it('comes from a name the networks allow', () => expect(TEXT_SENDER).toMatch(/^[A-Za-z0-9]{4,11}$/));
});

describe('ukMobile', () => {
    it.each(['07700 900123', '+44 7700 900123', '0044 7700 900123', '+44 (0)7700 900123'])('takes %s', (raw) => expect(ukMobile(raw)).toBe('447700900123'));
    it.each(['01628 123456', '+1 212 555 0100', '+353 85 123 4567', '07624 900123', '07012 345678', '07700', '', null])('refuses %s', (raw) => expect(ukMobile(raw)).toBeNull());
});

describe('settings', () => {
    it('is off without a token, and on in the demo, which sends nothing', () => {
        expect(textsOn({})).toBe(false);
        expect(textsOn({ SMS_WORKS_TOKEN: 'token' })).toBe(true);
        expect(textsOn({ DEMO_MODE: 'true' })).toBe(true);
    });

    it('only sends the token to The SMS Works, or a local stand-in', () => {
        const url = (SMS_WORKS_API_URL: string) => getSmsWorksConfig({ SMS_WORKS_TOKEN: 'token', SMS_WORKS_API_URL })?.baseUrl;
        expect(url('http://localhost:4012')).toBe('http://localhost:4012');
        expect(url('https://example.test')).toBe('https://api.thesmsworks.co.uk');
    });
});

describe('sending', () => {
    it('goes 30 minutes before check-in, not earlier', async () => {
        expect(await sendCheckInTextIfDue('r1', { now: later(-1) })).toBe(false);
        expect(mocks.fetch).not.toHaveBeenCalled();
        expect(await sendCheckInTextIfDue('r1', { now: due })).toBe(true);
        const [url, options] = mocks.fetch.mock.calls[0];
        expect(url).toBe('https://api.thesmsworks.co.uk/v1/message/send');
        expect(options.headers.Authorization).toBe('token');
        expect(JSON.parse(options.body)).toMatchObject({ sender: 'MhdCentral', destination: '447700900123', content: expect.stringContaining('4826') });
        expect(mocks.update).toHaveBeenCalledWith({ where: { id: 'r1' }, data: { checkInTextSentAt: due, checkInTextId: 'm1', checkInTextStatus: 'SENT' } });
    });

    it.each([
        ['texts are off', {}, ''],
        ['unpaid', { paymentStatus: 'AWAITING' }, 'token'],
        ['cancelled', { status: 'CANCELLED' }, 'token'],
        ['already texted', { checkInTextSentAt: due }, 'token'],
        ['not a UK mobile', { guestPhone: '+1 212 555 0100' }, 'token'],
        ['emailed hours ago, so already staying', { checkInEmailSentAt: later(-300) }, 'token'],
    ])('does nothing when %s', async (_why, over, token) => {
        vi.stubEnv('SMS_WORKS_TOKEN', token);
        mocks.findUnique.mockImplementation(async () => booking(over));
        expect(await sendCheckInTextIfDue('r1', { now: due })).toBe(false);
        expect(mocks.fetch).not.toHaveBeenCalled();
        expect(mocks.notifyHosts).not.toHaveBeenCalled();
    });

    it('tells the hosts if it is refused, without the code in the logs, and never throws', async () => {
        mocks.fetch.mockImplementation(async () => answer(402, { message: 'No credit for: code 4826', errorCode: 4021 }));
        expect(await sendCheckInTextIfDue('r1', { now: due })).toBe(false);
        expect(mocks.notifyHosts).toHaveBeenCalledTimes(1);
        expect(mocks.notifyHosts.mock.calls[0][1]).toContain('07700 900123');
        expect(vi.mocked(console.error).mock.calls.flat().join(' ')).not.toContain('4826');

        mocks.findUnique.mockImplementation(async () => { throw new Error('database down'); });
        expect(await sendCheckInTextIfDue('r1', { now: due })).toBe(false);
    });
});

describe('checking it arrived', () => {
    const sent = booking({ checkInTextId: 'm1', checkInTextStatus: 'SENT', checkInTextSentAt: due });
    beforeEach(() => mocks.findMany.mockImplementation(async () => [sent]));

    it.each([
        ['DELIVERED', 15, { arrived: 1, problems: 0 }],
        ['SENT', 15, { arrived: 0, problems: 0 }],
        ['SENT', 30, { arrived: 0, problems: 1 }],
        ['UNDELIVERABLE', 15, { arrived: 0, problems: 1 }],
    ])('%s after %i minutes', async (status, minutes, expected) => {
        mocks.fetch.mockImplementation(async () => answer(200, { status }));
        expect(await checkTextsArrived(later(minutes))).toEqual(expected);
        expect(mocks.notifyHosts).toHaveBeenCalledTimes(expected.problems);
    });

    it('gives up in the end if The SMS Works does not answer', async () => {
        mocks.fetch.mockImplementation(async () => { throw new Error('timeout'); });
        expect(await checkTextsArrived(later(15))).toEqual({ arrived: 0, problems: 0 });
        expect(await checkTextsArrived(later(30))).toEqual({ arrived: 0, problems: 1 });
    });
});
