import { beforeEach, describe, expect, it, vi } from 'vitest';

type Attempt = { id: number; emailHash: string; ipHash: string; createdAt: Date };
const db = vi.hoisted(() => ({ rows: [] as { id: number; emailHash: string; ipHash: string; createdAt: Date }[], next: 1 }));
vi.mock('./prismadb', () => {
    type Where = { id?: number; emailHash?: string; ipHash?: string; createdAt?: { gte?: Date; lt?: Date } };
    const matches = (r: Attempt, w: Where) =>
        (w.id === undefined || r.id === w.id) && (!w.emailHash || r.emailHash === w.emailHash) && (!w.ipHash || r.ipHash === w.ipHash)
        && (!w.createdAt?.gte || r.createdAt >= w.createdAt.gte) && (!w.createdAt?.lt || r.createdAt < w.createdAt.lt);
    return {
        default: {
            loginAttempt: {
                create: async ({ data }: { data: Omit<Attempt, 'id'> }) => { const row = { id: db.next++, ...data }; db.rows.push(row); return row; },
                count: async ({ where }: { where: Where }) => db.rows.filter((r) => matches(r, where)).length,
                deleteMany: async ({ where }: { where: Where }) => { db.rows = db.rows.filter((r) => !matches(r, where)); },
            },
        },
    };
});

import { allowLoginAttempt, clearLoginAttempts, clientIp, deleteOldLoginAttempts } from './loginLimit';

const now = new Date('2027-01-10T12:00:00Z');
const later = (minutes: number) => new Date(now.getTime() + minutes * 60_000);

describe('login limits', () => {
    beforeEach(() => { db.rows = []; });

    it('stops after 5 tries from one place, whatever the capitals, until 15 minutes pass', async () => {
        for (let i = 0; i < 5; i++) expect(await allowLoginAttempt('a@example.test', '1.1.1.1', now)).toBe(true);
        expect(await allowLoginAttempt('A@Example.test', '1.1.1.1', now)).toBe(false);
        expect(await allowLoginAttempt('a@example.test', '2.2.2.2', now)).toBe(true); // the real person, elsewhere
        expect(await allowLoginAttempt('a@example.test', '1.1.1.1', later(16))).toBe(true);
    });

    it('stops one place trying many accounts, and many places trying one account', async () => {
        for (let i = 0; i < 20; i++) expect(await allowLoginAttempt(`u${i}@example.test`, '1.1.1.1', now)).toBe(true);
        expect(await allowLoginAttempt('new@example.test', '1.1.1.1', now)).toBe(false);
        for (let i = 0; i < 30; i++) expect(await allowLoginAttempt('b@example.test', `9.9.9.${i}`, now)).toBe(true);
        expect(await allowLoginAttempt('b@example.test', '8.8.8.8', now)).toBe(false);
    });

    it('starts again after logging in, and stores no readable email or IP', async () => {
        for (let i = 0; i < 5; i++) await allowLoginAttempt('a@example.test', '1.1.1.1', now);
        expect(JSON.stringify(db.rows)).not.toMatch(/example|1\.1\.1\.1/);
        await clearLoginAttempts('a@example.test');
        expect(await allowLoginAttempt('a@example.test', '1.1.1.1', now)).toBe(true);
        await deleteOldLoginAttempts(later(25 * 60));
        expect(db.rows).toHaveLength(0);
    });

    it('reads the address Vercel passes on', () => {
        expect(clientIp({ 'x-forwarded-for': '1.2.3.4, 5.6.7.8' })).toBe('1.2.3.4');
        expect(clientIp({ 'x-real-ip': '9.9.9.9', 'x-forwarded-for': '1.2.3.4' })).toBe('9.9.9.9');
        expect(clientIp(undefined)).toBe('unknown');
    });
});
