import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { getCurrentUser } = vi.hoisted(() => ({ getCurrentUser: vi.fn() }));
vi.mock('@/app/actions/getCurrentUser', () => ({ default: getCurrentUser }));

import { isAdminEmail, requireAdmin } from './admin';

describe('isAdminEmail', () => {
    afterEach(() => vi.unstubAllEnvs());

    it('nobody is an admin when ADMIN_EMAILS is unset', () => {
        vi.stubEnv('ADMIN_EMAILS', '');
        expect(isAdminEmail('host@example.com')).toBe(false);
    });

    it('matches listed emails, ignoring case and spaces', () => {
        vi.stubEnv('ADMIN_EMAILS', 'Host@Example.com, owner@example.org ,');
        expect(isAdminEmail('host@example.com')).toBe(true);
        expect(isAdminEmail(' OWNER@example.org ')).toBe(true);
    });

    it('rejects unlisted, partial and missing emails', () => {
        vi.stubEnv('ADMIN_EMAILS', 'host@example.com');
        expect(isAdminEmail('guest@example.com')).toBe(false);
        expect(isAdminEmail('host@example.com.evil.io')).toBe(false);
        expect(isAdminEmail('ost@example.com')).toBe(false);
        expect(isAdminEmail(null)).toBe(false);
        expect(isAdminEmail(undefined)).toBe(false);
        expect(isAdminEmail('')).toBe(false);
    });

    it('an empty entry does not make everyone an admin', () => {
        vi.stubEnv('ADMIN_EMAILS', ',,');
        expect(isAdminEmail('')).toBe(false);
        expect(isAdminEmail('anyone@example.com')).toBe(false);
    });
});

describe('requireAdmin', () => {
    beforeEach(() => getCurrentUser.mockReset());

    it('returns 401 when signed out', async () => {
        getCurrentUser.mockResolvedValue(null);
        const { user, response } = await requireAdmin();
        expect(user).toBeUndefined();
        expect(response?.status).toBe(401);
    });

    it('returns 403 for a signed-in non-admin', async () => {
        getCurrentUser.mockResolvedValue({ id: 'u1', isAdmin: false });
        const { user, response } = await requireAdmin();
        expect(user).toBeUndefined();
        expect(response?.status).toBe(403);
    });

    it('returns the user for an admin', async () => {
        const admin = { id: 'u2', isAdmin: true };
        getCurrentUser.mockResolvedValue(admin);
        const { user, response } = await requireAdmin();
        expect(response).toBeUndefined();
        expect(user).toBe(admin);
    });
});
