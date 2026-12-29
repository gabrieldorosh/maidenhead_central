import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Row = { id: string; codeHash: string; tries: number; createdAt: Date; expiresAt: Date };
const state = vi.hoisted(() => ({ row: null as null | { id: string; codeHash: string; tries: number; createdAt: Date; expiresAt: Date }, send: vi.fn() }));
vi.mock('./mailer', () => ({ createMailer: () => ({ emails: { send: state.send } }) }));
vi.mock('./prismadb', () => ({
    default: {
        loginCode: {
            findUnique: async () => state.row,
            upsert: async ({ create }: { create: Row }) => { state.row = { ...create }; },
            updateMany: async ({ where }: { where: { tries: { lt: number }; expiresAt: { gt: Date } } }) => {
                if (!state.row || state.row.tries >= where.tries.lt || state.row.expiresAt <= where.expiresAt.gt) return { count: 0 };
                state.row.tries += 1;
                return { count: 1 };
            },
            deleteMany: async ({ where }: { where: { codeHash?: string } }) => {
                if (!state.row || (where.codeHash && where.codeHash !== state.row.codeHash)) return { count: 0 };
                state.row = null;
                return { count: 1 };
            },
        },
    },
}));

import { checkLoginCode, needsLoginCode } from './loginCode';
import { LOGIN_CODE_EXPIRED, LOGIN_CODE_NOT_SENT_ERROR, LOGIN_CODE_RECENT, LOGIN_CODE_SENT, WRONG_LOGIN_CODE } from './loginCodeMessages';

const host = { id: 'h1', name: 'Hannah', email: 'host@example.test', role: 'admin', emailVerified: new Date(0) };
const now = new Date('2027-01-10T12:00:00Z');
const later = (seconds: number) => new Date(now.getTime() + seconds * 1000);
const emailed = () => (state.send.mock.lastCall![0].subject as string).slice(0, 6);
const wrong = () => (emailed() === '000000' ? '111111' : '000000');

beforeEach(() => {
    state.row = null;
    state.send.mockReset().mockResolvedValue({ data: { id: '1' }, error: null });
    vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe('needsLoginCode', () => {
    it('is for hosts only', () => {
        expect(needsLoginCode(host)).toBe(true);
        expect(needsLoginCode({ ...host, role: null })).toBe(false);
        expect(needsLoginCode({ ...host, role: 'cleaner' })).toBe(false);
    });

    it('can be switched off, and is off in the demo', () => {
        vi.stubEnv('HOST_LOGIN_CODES', 'Off');
        expect(needsLoginCode(host)).toBe(false);
        vi.stubEnv('HOST_LOGIN_CODES', '');
        expect(needsLoginCode(host)).toBe(true);
        vi.stubEnv('DEMO_MODE', 'true');
        expect(needsLoginCode(host)).toBe(false);
    });
});

describe('checkLoginCode', () => {
    it('emails a code, stores it scrambled, and lets the host in with it once', async () => {
        await expect(checkLoginCode(host, undefined, now)).rejects.toThrow(LOGIN_CODE_SENT);
        const code = emailed();
        expect(code).toMatch(/^\d{6}$/);
        expect(state.send.mock.lastCall![0]).toMatchObject({ to: ['host@example.test'], html: expect.stringContaining(code) });
        expect(JSON.stringify(state.row)).not.toContain(code);
        await expect(checkLoginCode(host, ` ${code.slice(0, 3)} ${code.slice(3)}`, later(30))).resolves.toBeUndefined();
        await expect(checkLoginCode(host, code, later(31))).rejects.toThrow(LOGIN_CODE_EXPIRED);
    });

    it('stops working after five wrong tries, or ten minutes', async () => {
        await expect(checkLoginCode(host, '', now)).rejects.toThrow(LOGIN_CODE_SENT);
        for (let i = 0; i < 5; i++) await expect(checkLoginCode(host, wrong(), later(5))).rejects.toThrow(WRONG_LOGIN_CODE);
        await expect(checkLoginCode(host, emailed(), later(6))).rejects.toThrow(LOGIN_CODE_EXPIRED);
        // A used-up code can be replaced straight away
        await expect(checkLoginCode(host, '', later(7))).rejects.toThrow(LOGIN_CODE_SENT);
        await expect(checkLoginCode(host, emailed(), later(7 + 601))).rejects.toThrow(LOGIN_CODE_EXPIRED);
    });

    it('sends at most one a minute, and the first keeps working until then', async () => {
        await expect(checkLoginCode(host, '', now)).rejects.toThrow(LOGIN_CODE_SENT);
        const first = emailed();
        await expect(checkLoginCode(host, '', later(59))).rejects.toThrow(LOGIN_CODE_RECENT);
        expect(state.send).toHaveBeenCalledTimes(1);
        await expect(checkLoginCode(host, first, later(59))).resolves.toBeUndefined();
    });

    it('lets the host in with just the password when the email service is down', async () => {
        state.send.mockResolvedValue({ data: null, error: { name: 'application_error', message: 'down', statusCode: 503 } });
        await expect(checkLoginCode(host, '', now)).resolves.toBeUndefined();
        state.send.mockRejectedValue(new Error('network'));
        await expect(checkLoginCode(host, '', now)).resolves.toBeUndefined();
        expect(state.row).toBeNull();
    });

    it('never skips the code because of the sending limit, which an attacker could use up', async () => {
        vi.useFakeTimers();
        try {
            const limited = { data: null, error: { name: 'rate_limit_exceeded', message: 'slow down', statusCode: 429 } };
            state.send.mockResolvedValue(limited);
            const refused = expect(checkLoginCode(host, '', now)).rejects.toThrow(LOGIN_CODE_NOT_SENT_ERROR);
            await vi.runAllTimersAsync();
            await refused;
            expect(state.send).toHaveBeenCalledTimes(2);
            expect(state.row).toBeNull();
            // A brief limit clears by the second try
            state.send.mockResolvedValueOnce(limited).mockResolvedValue({ data: { id: '1' }, error: null });
            const sent = expect(checkLoginCode(host, '', now)).rejects.toThrow(LOGIN_CODE_SENT);
            await vi.runAllTimersAsync();
            await sent;
        } finally {
            vi.useRealTimers();
        }
    });
});
