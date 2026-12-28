import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ run: null as null | { finishedAt: Date; lastError: string | null }, sendAlert: vi.fn() }));
vi.mock('./alerts', async (original) => ({ ...(await original<object>()), sendAlert: db.sendAlert }));
vi.mock('./prismadb', () => ({
    default: { jobRun: { findUnique: async () => db.run, upsert: async ({ update }: { update: typeof db.run }) => { db.run = update; } } },
}));

import { forEachSafely, runJob } from './jobRuns';

describe('runJob', () => {
    beforeEach(() => { db.run = null; db.sendAlert.mockReset(); });

    it('carries on after a part fails, and reports it', async () => {
        const result = await runJob('test', {
            broken: async () => { throw new Error('no mongodb://user:pass@host'); },
            fine: async () => 3,
        });
        expect(result.fine).toBe(3);
        expect(result.errors).toHaveLength(1);
        expect(db.run?.lastError).toContain('broken:');
        expect(db.run?.lastError).not.toContain('pass');
    });

    it('emails the hosts when it starts failing, not on every run', async () => {
        const fail = { part: async () => { throw new Error('down'); } };
        const work = { part: async () => 1 };
        await runJob('test', fail);
        await runJob('test', fail);
        expect(db.sendAlert).toHaveBeenCalledTimes(1);
        await runJob('test', work);
        expect(db.run?.lastError).toBeNull();
        await runJob('test', fail);
        expect(db.sendAlert).toHaveBeenCalledTimes(2);
    });
});

describe('forEachSafely', () => {
    it('does every item, then says how many failed', async () => {
        const done: number[] = [];
        await expect(forEachSafely([1, 2, 3], async (n) => { if (n === 2) throw new Error('two'); done.push(n); })).rejects.toThrow('1 of 3 failed. First: two');
        expect(done).toEqual([1, 3]);
    });
});
