import { describe, expect, it, vi } from 'vitest';

vi.mock('./prismadb', () => ({ default: {} }));
vi.mock('./notifyHosts', () => ({ notifyHosts: vi.fn() }));
vi.mock('./mailer', () => ({ createMailer: vi.fn() }));

import { deviceKey, isLoginStillValid } from './hostSecurity';
import { passwordProblem } from './passwordRules';

const now = new Date('2027-01-30T12:00:00Z');
const daysAgo = (days: number) => now.getTime() - days * 24 * 60 * 60 * 1000;
const host = { role: 'admin', email: 'h@example.test', emailVerified: new Date(0) };

describe('isLoginStillValid', () => {
    it('logs hosts and cleaners out after 14 days, but not guests', () => {
        expect(isLoginStillValid(host, daysAgo(13), now)).toBe(true);
        expect(isLoginStillValid(host, daysAgo(15), now)).toBe(false);
        expect(isLoginStillValid({ ...host, role: 'cleaner' }, daysAgo(15), now)).toBe(false);
        expect(isLoginStillValid(host, undefined, now)).toBe(false);
        expect(isLoginStillValid({ ...host, role: null }, daysAgo(25), now)).toBe(true);
    });

    it('ends every login from before a password change', () => {
        const user = { ...host, role: null, passwordChangedAt: new Date(daysAgo(2)) };
        expect(isLoginStillValid(user, daysAgo(3), now)).toBe(false);
        expect(isLoginStillValid(user, daysAgo(1), now)).toBe(true);
    });
});

it('deviceKey ignores browser updates but not a different browser', () => {
    const chrome = (v: string) => `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/${v} Safari/537.36`;
    expect(deviceKey(chrome('143.0.0.0'))).toBe(deviceKey(chrome('144.0.1.2')));
    expect(deviceKey(chrome('143.0.0.0'))).not.toBe(deviceKey('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Safari/604.1'));
});

it('passwordProblem blocks short and obvious passwords', () => {
    for (const bad of ['short', 'Password123!', 'passw0rd2026', '1234567890', 'aaaaaaaaaa1', 'maidenhead2026', 'gabriel12345']) {
        expect(passwordProblem(bad, 'gabriel@example.test'), bad).not.toBeNull();
    }
    for (const good of ['river-lamp-copper', 'new-password-456', 'correct horse 9']) {
        expect(passwordProblem(good, 'gabriel@example.test'), good).toBeNull();
    }
});
