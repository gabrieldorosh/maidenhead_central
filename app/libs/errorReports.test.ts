import { beforeEach, describe, expect, it, vi } from 'vitest';

type Row = { id: string; what: string; page: string; message: string; count: number; unsent: number; lastAt: Date; emailedAt: Date | null };
const db = vi.hoisted(() => ({ rows: new Map<string, Row>(), summaryAt: null as Date | null, down: false, sendAlert: vi.fn() }));

vi.mock('./alerts', async (original) => ({ ...(await original<object>()), sendAlert: db.sendAlert, alertRecipients: () => ['a@example.test'] }));
vi.mock('./prismadb', () => {
    const change = (row: Row, data: Record<string, unknown>) => {
        for (const [key, value] of Object.entries(data)) {
            const step = value as { increment?: number; decrement?: number };
            const target = row as unknown as Record<string, unknown>;
            if (step?.increment) target[key] = (target[key] as number) + step.increment;
            else if (step?.decrement) target[key] = (target[key] as number) - step.decrement;
            else target[key] = value;
        }
        return { ...row };
    };
    return {
        default: {
            errorReport: {
                upsert: async ({ where, create, update }: { where: { id: string }; create: Row; update: Record<string, unknown> }) => {
                    if (db.down) throw new Error('no database');
                    const row = db.rows.get(where.id);
                    if (row) return change(row, update);
                    db.rows.set(where.id, { ...create, emailedAt: null });
                    return { ...create, emailedAt: null };
                },
                count: async ({ where }: { where: { emailedAt: { gte: Date } } }) =>
                    [...db.rows.values()].filter((r) => r.emailedAt && r.emailedAt >= where.emailedAt.gte).length,
                updateMany: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => { change(db.rows.get(where.id)!, data); return { count: 1 }; },
                update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => change(db.rows.get(where.id)!, data),
                findMany: async () => [...db.rows.values()].filter((r) => r.unsent > 0).map((r) => ({ ...r })),
                deleteMany: async () => ({ count: 0 }),
            },
            jobRun: {
                findUnique: async () => db.summaryAt && { finishedAt: db.summaryAt },
                upsert: async ({ update }: { update: { finishedAt: Date } }) => { db.summaryAt = update.finishedAt; },
            },
        },
    };
});

import { deviceName, hidePersonal, MAX_NEW_FAULT_EMAILS_PER_DAY, reportError, safeMessage, sendErrorSummary } from './errorReports';
import { cleanPath } from './cleanPath';
import { isNoise } from './reportFromBrowser';

const at = (minutes: number) => new Date(Date.UTC(2027, 0, 1, 12, minutes));
const fault = (message = 'boom') => ({ what: "a page didn't load", page: '/listings', message });

describe('error emails', () => {
    beforeEach(() => {
        db.rows.clear();
        db.summaryAt = null;
        db.down = false;
        db.sendAlert.mockReset();
        db.sendAlert.mockResolvedValue(true);
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    it('emails a new fault at once, and counts repeats for one later email', async () => {
        await reportError(fault(), at(0));
        await reportError(fault(), at(1));
        await reportError(fault(), at(2));
        expect(db.sendAlert).toHaveBeenCalledTimes(1);

        expect(await sendErrorSummary(at(15))).toBe(2);
        expect(db.sendAlert).toHaveBeenLastCalledWith('2 more visitor errors since the last email', [expect.stringContaining('2 times')]);
        // Nothing new, then something new but too soon, then an hour on
        expect(await sendErrorSummary(at(90))).toBe(0);
        await reportError(fault(), at(91));
        db.summaryAt = at(80);
        expect(await sendErrorSummary(at(95))).toBe(0);
        expect(await sendErrorSummary(at(140))).toBe(1);
    });

    it('treats the same fault with another number in it as one, and different faults as two', async () => {
        await reportError(fault('Took 31 ms'), at(0));
        await reportError(fault('Took 99 ms'), at(0));
        await reportError(fault('Something else'), at(0));
        expect(db.sendAlert).toHaveBeenCalledTimes(2);
    });

    it('stops sending one email each after the daily limit, and puts the rest in the hourly one', async () => {
        const extra = 3;
        for (let i = 0; i < MAX_NEW_FAULT_EMAILS_PER_DAY + extra; i++) await reportError(fault(`fault ${String.fromCharCode(97 + i)}`), at(0));
        expect(db.sendAlert).toHaveBeenCalledTimes(MAX_NEW_FAULT_EMAILS_PER_DAY);
        expect(await sendErrorSummary(at(1))).toBe(extra);
    });

    it('keeps an error for the hourly email if its own could not be sent', async () => {
        db.sendAlert.mockResolvedValueOnce(false);
        await reportError(fault(), at(0));
        expect(await sendErrorSummary(at(15))).toBe(1);
    });

    it('still emails, once an hour, when the database is down', async () => {
        db.down = true;
        await reportError(fault(), at(0));
        await reportError(fault('another'), at(5));
        expect(db.sendAlert).toHaveBeenCalledTimes(1);
        expect(db.sendAlert.mock.calls[0][1].join(' ')).toContain('database may be down');
    });
});

describe('what the emails leave out', () => {
    it('hides emails, phone numbers, postcodes and secret links', () => {
        const hidden = hidePersonal('jo.b+x@mail.co.uk 07700 900123 +44 7700 900123 SL6 1AB https://x.test/pay/abc.def?token=zzz');
        expect(hidden).toBe('[email] [number] [number] [postcode] /pay/[private link]');
    });

    it("leaves out the booking Prisma was saving", () => {
        const error = Object.assign(new Error('\nInvalid `prisma.bookingRequest.create()` invocation:\n\n{\n  data: {\n    guestName: "Jo Bloggs"\n  }\n}\n\nArgument `nights` is missing.'), { name: 'PrismaClientValidationError' });
        expect(safeMessage(error)).toBe('Invalid `prisma.bookingRequest.create()` invocation: Argument `nights` is missing.');
    });

    it('keeps secrets and ids out of addresses', () => {
        expect(cleanPath('/reset-password?token=secret')).toBe('/reset-password');
        expect(cleanPath('/review/abc')).toBe('/review/[private link]');
        expect(cleanPath('/api/pay/abc/checkout')).toBe('/api/pay/[private link]/checkout');
        expect(cleanPath('/api/listings/64b7f0a1c2d3e4f5a6b7c8d9/ics')).toBe('/api/listings/[id]/ics');
        expect(cleanPath('/listings/stonefield-park')).toBe('/listings/stonefield-park');
    });

    it('names the browser and device only', () => {
        expect(deviceName('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1')).toBe('Safari on iPhone');
        expect(deviceName(null)).toBe('Unknown browser');
    });
});

describe('isNoise', () => {
    it("skips what isn't ours, and keeps what is", () => {
        expect(isNoise('Script error.')).toBe(true);
        expect(isNoise('TypeError: x', 'at chrome-extension://abc/a.js')).toBe(true);
        expect(isNoise("TypeError: Cannot read properties of undefined (reading 'id')")).toBe(false);
    });
});
