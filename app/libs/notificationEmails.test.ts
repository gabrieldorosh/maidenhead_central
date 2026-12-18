import { describe, expect, it } from 'vitest';

import { adminEmailsFromEnv, resolveNotificationEmails, validateNotificationEmails } from './notificationEmails';

describe('notification emails', () => {
    const env = { ADMIN_EMAILS: ' Gabe@Example.com, dad@example.com ,' };

    it('start as ADMIN_EMAILS', () => {
        expect(adminEmailsFromEnv(env)).toEqual(['gabe@example.com', 'dad@example.com']);
        expect(resolveNotificationEmails([], 'host@example.com', env)).toEqual(['gabe@example.com', 'dad@example.com']);
    });

    it('use the saved list once there is one', () => {
        expect(resolveNotificationEmails(['a@example.com'], 'host@example.com', env)).toEqual(['a@example.com']);
    });

    it('fall back to the listing owner with nothing else', () => {
        expect(resolveNotificationEmails(null, 'host@example.com', {})).toEqual(['host@example.com']);
        expect(resolveNotificationEmails(null, null, {})).toEqual([]);
    });

    it('validates edits', () => {
        expect(validateNotificationEmails([' A@example.com', 'a@example.com', 'b@example.com'])).toEqual({ ok: true, emails: ['a@example.com', 'b@example.com'] });
        expect(validateNotificationEmails(['nope']).ok).toBe(false);
        expect(validateNotificationEmails([]).ok).toBe(false);
        expect(validateNotificationEmails('a@example.com').ok).toBe(false);
        expect(validateNotificationEmails(Array.from({ length: 11 }, (_, i) => `a${i}@example.com`)).ok).toBe(false);
    });
});
