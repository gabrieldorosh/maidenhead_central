import { afterEach, describe, expect, it, vi } from 'vitest';

import { isAdminUser, isCleanerUser } from './admin';
import { isRole } from './roles';

describe('roles', () => {
    afterEach(() => vi.unstubAllEnvs());

    it('recognises admin and cleaner only', () => {
        expect(isRole('admin')).toBe(true);
        expect(isRole('cleaner')).toBe(true);
        expect(isRole('Admin')).toBe(false);
        expect(isRole('guest')).toBe(false);
        expect(isRole(null)).toBe(false);
    });

    it('admins come from the role or ADMIN_EMAILS', () => {
        vi.stubEnv('ADMIN_EMAILS', 'owner@example.com');
        expect(isAdminUser({ role: 'admin', email: 'someone@example.com' })).toBe(true);
        expect(isAdminUser({ role: null, email: 'Owner@Example.com' })).toBe(true);
        expect(isAdminUser({ role: 'cleaner', email: 'owner@example.com' })).toBe(true);
        expect(isAdminUser({ role: 'cleaner', email: 'cleaner@example.com' })).toBe(false);
        expect(isAdminUser({ role: null, email: null })).toBe(false);
    });

    it('cleaners come from the role only', () => {
        expect(isCleanerUser({ role: 'cleaner' })).toBe(true);
        expect(isCleanerUser({ role: 'admin' })).toBe(false);
        expect(isCleanerUser({ role: null })).toBe(false);
        expect(isCleanerUser({})).toBe(false);
    });
});
