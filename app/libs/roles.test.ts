import { afterEach, describe, expect, it, vi } from 'vitest';

import { isAdminUser, isCleanerUser } from './admin';
import { isRole } from './roles';

const verified = new Date('2026-12-01T00:00:00Z');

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
        expect(isAdminUser({ role: 'admin', email: 'someone@example.com', emailVerified: verified })).toBe(true);
        expect(isAdminUser({ role: null, email: 'Owner@Example.com', emailVerified: verified })).toBe(true);
        expect(isAdminUser({ role: 'cleaner', email: 'owner@example.com', emailVerified: verified })).toBe(true);
        expect(isAdminUser({ role: 'cleaner', email: 'cleaner@example.com', emailVerified: verified })).toBe(false);
        expect(isAdminUser({ role: null, email: null, emailVerified: verified })).toBe(false);
    });

    it('an unverified email gets no admin or cleaner access', () => {
        vi.stubEnv('ADMIN_EMAILS', 'owner@example.com');
        // Someone signing up with the owner's address before the owner does
        expect(isAdminUser({ role: null, email: 'owner@example.com', emailVerified: null })).toBe(false);
        expect(isAdminUser({ role: 'admin', email: 'someone@example.com' })).toBe(false);
        expect(isCleanerUser({ role: 'cleaner', emailVerified: null })).toBe(false);
        // Dates arrive as strings once sent to the browser
        expect(isAdminUser({ role: 'admin', emailVerified: verified.toISOString() })).toBe(true);
    });

    it('cleaners come from the role only', () => {
        expect(isCleanerUser({ role: 'cleaner', emailVerified: verified })).toBe(true);
        expect(isCleanerUser({ role: 'admin', emailVerified: verified })).toBe(false);
        expect(isCleanerUser({ role: null, emailVerified: verified })).toBe(false);
        expect(isCleanerUser({})).toBe(false);
    });
});
