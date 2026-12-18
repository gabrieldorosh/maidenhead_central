import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';

import { isDemoMode } from './demo';
import { canResetDemo, DemoResetRefused, resetDemoData } from './demoSeed';

function fakePrisma({ liveHome = false, listings = 0, demoHost = false } = {}) {
    const deleteMany = vi.fn();
    return {
        deleteMany,
        client: {
            listing: {
                findFirst: vi.fn(async () => (liveHome ? { id: '6767152367163c0d2200739c' } : null)),
                count: vi.fn(async () => listings),
                deleteMany,
            },
            user: { findUnique: vi.fn(async () => (demoHost ? { id: 'u1' } : null)), deleteMany },
        } as unknown as PrismaClient,
    };
}

describe('isDemoMode', () => {
    it('is on only for DEMO_MODE=true', () => {
        expect(isDemoMode({ DEMO_MODE: 'true' })).toBe(true);
        expect(isDemoMode({ DEMO_MODE: ' TRUE ' })).toBe(true);
        expect(isDemoMode({ DEMO_MODE: '1' })).toBe(false);
        expect(isDemoMode({})).toBe(false);
    });
});

describe('canResetDemo', () => {
    afterEach(() => vi.unstubAllEnvs());

    it('refuses when DEMO_MODE is off', async () => {
        vi.stubEnv('DEMO_MODE', '');
        expect(await canResetDemo(fakePrisma().client)).toMatchObject({ ok: false });
    });

    it('refuses a database holding the real homes, even in demo mode', async () => {
        vi.stubEnv('DEMO_MODE', 'true');
        expect(await canResetDemo(fakePrisma({ liveHome: true, demoHost: true, listings: 3 }).client)).toMatchObject({ ok: false });
    });

    it('refuses a database with homes but no demo host', async () => {
        vi.stubEnv('DEMO_MODE', 'true');
        expect(await canResetDemo(fakePrisma({ listings: 2 }).client)).toMatchObject({ ok: false });
    });

    it('allows an empty database or the demo database', async () => {
        vi.stubEnv('DEMO_MODE', 'true');
        expect(await canResetDemo(fakePrisma().client)).toEqual({ ok: true });
        expect(await canResetDemo(fakePrisma({ listings: 3, demoHost: true }).client)).toEqual({ ok: true });
    });

    it('deletes nothing when refused', async () => {
        vi.stubEnv('DEMO_MODE', 'true');
        const prisma = fakePrisma({ liveHome: true });
        await expect(resetDemoData(prisma.client)).rejects.toBeInstanceOf(DemoResetRefused);
        expect(prisma.deleteMany).not.toHaveBeenCalled();
    });
});
