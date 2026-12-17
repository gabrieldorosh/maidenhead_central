import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { db, send } = vi.hoisted(() => ({
    db: {
        emailVerificationToken: {
            findFirst: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            deleteMany: vi.fn(),
        },
        user: { findUnique: vi.fn(), update: vi.fn() },
    },
    send: vi.fn(),
}));
vi.mock('./prismadb', () => ({ default: db }));
vi.mock('resend', () => ({
    Resend: class {
        emails = { send };
    },
}));

import {
    hashVerificationToken,
    isOAuthEmailVerified,
    sendVerificationEmail,
    verificationUrl,
    verifyEmailToken,
    VERIFICATION_TOKEN_TTL_HOURS,
} from './emailVerification';

const now = new Date('2026-12-17T12:00:00Z');
const user = { id: 'u1', email: 'guest@example.com', name: 'Guest <b>' };

beforeEach(() => {
    for (const fn of [
        ...Object.values(db.emailVerificationToken),
        ...Object.values(db.user),
        send,
    ]) fn.mockReset();
    db.emailVerificationToken.deleteMany.mockResolvedValue({ count: 0 });
    db.emailVerificationToken.create.mockResolvedValue({});
    vi.stubEnv('NEXTAUTH_URL', 'https://example.test/');
    vi.stubEnv('RESEND_API_KEY', 're_test');
    vi.stubEnv('EMAIL_FROM_ADDRESS', 'hello@example.test');
});
afterEach(() => vi.unstubAllEnvs());

describe('sendVerificationEmail', () => {
    it('stores only a hash of the token and emails the link', async () => {
        db.emailVerificationToken.findFirst.mockResolvedValue(null);
        send.mockResolvedValue({ error: null });

        expect(await sendVerificationEmail(user, now)).toEqual({ sent: true });

        // Earlier links stop working
        expect(db.emailVerificationToken.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
        const stored = db.emailVerificationToken.create.mock.calls[0][0].data;
        expect(stored.expiresAt).toEqual(new Date(now.getTime() + VERIFICATION_TOKEN_TTL_HOURS * 3600 * 1000));

        const email = send.mock.calls[0][0];
        expect(email.to).toEqual(['guest@example.com']);
        const token = decodeURIComponent(email.html.match(/token=([^"&]+)/)[1]);
        expect(hashVerificationToken(token)).toBe(stored.tokenHash);
        expect(stored.tokenHash).not.toBe(token);
        expect(email.html).toContain('https://example.test/api/verify-email?token=');
        expect(email.html).toContain('Guest &lt;b&gt;');
    });

    it('does not send again within a minute', async () => {
        db.emailVerificationToken.findFirst.mockResolvedValue({ createdAt: new Date(now.getTime() - 30_000) });

        expect(await sendVerificationEmail(user, now)).toEqual({ sent: false, reason: 'cooldown' });
        expect(send).not.toHaveBeenCalled();
        expect(db.emailVerificationToken.create).not.toHaveBeenCalled();
    });

    it('sends again after a minute', async () => {
        db.emailVerificationToken.findFirst.mockResolvedValue({ createdAt: new Date(now.getTime() - 61_000) });
        send.mockResolvedValue({ error: null });

        expect(await sendVerificationEmail(user, now)).toEqual({ sent: true });
    });

    it('removes the token when the email fails, so they can retry straight away', async () => {
        db.emailVerificationToken.findFirst.mockResolvedValue(null);
        send.mockResolvedValue({ error: { message: 'boom' } });
        vi.spyOn(console, 'error').mockImplementation(() => {});

        expect(await sendVerificationEmail(user, now)).toEqual({ sent: false, reason: 'email-failed' });
        expect(db.emailVerificationToken.deleteMany).toHaveBeenLastCalledWith({ where: { userId: 'u1' } });
    });
});

describe('sendVerificationEmail without email settings', () => {
    it.each(['RESEND_API_KEY', 'EMAIL_FROM_ADDRESS'])('fails without %s and creates no link', async (name) => {
        db.emailVerificationToken.findFirst.mockResolvedValue(null);
        vi.stubEnv(name, '');
        vi.spyOn(console, 'error').mockImplementation(() => {});

        expect(await sendVerificationEmail(user, now)).toEqual({ sent: false, reason: 'email-failed' });
        expect(send).not.toHaveBeenCalled();
        expect(db.emailVerificationToken.create).not.toHaveBeenCalled();
    });

    it('falls back to a sender name when EMAIL_FROM_NAME is unset', async () => {
        db.emailVerificationToken.findFirst.mockResolvedValue(null);
        vi.stubEnv('EMAIL_FROM_NAME', '');
        send.mockResolvedValue({ error: null });

        await sendVerificationEmail(user, now);
        expect(send.mock.calls[0][0].from).toBe('Maidenhead Central <hello@example.test>');
    });
});

describe('verifyEmailToken', () => {
    const record = (expiresAt: Date) => ({ id: 't1', userId: 'u1', expiresAt });

    it('rejects missing, oversized and unknown tokens', async () => {
        expect(await verifyEmailToken(null, now)).toBe('invalid');
        expect(await verifyEmailToken('', now)).toBe('invalid');
        expect(await verifyEmailToken('x'.repeat(201), now)).toBe('invalid');
        db.emailVerificationToken.findUnique.mockResolvedValue(null);
        expect(await verifyEmailToken('nope', now)).toBe('invalid');
        expect(db.emailVerificationToken.findUnique).toHaveBeenCalledWith({
            where: { tokenHash: hashVerificationToken('nope') },
        });
        expect(db.user.update).not.toHaveBeenCalled();
    });

    it('rejects expired tokens and deletes them', async () => {
        db.emailVerificationToken.findUnique.mockResolvedValue(record(now));

        expect(await verifyEmailToken('abc', now)).toBe('expired');
        expect(db.emailVerificationToken.deleteMany).toHaveBeenCalledWith({ where: { id: 't1' } });
        expect(db.user.update).not.toHaveBeenCalled();
    });

    it('verifies the user and uses up their links', async () => {
        db.emailVerificationToken.findUnique.mockResolvedValue(record(new Date(now.getTime() + 1000)));
        db.user.findUnique.mockResolvedValue({ emailVerified: null });

        expect(await verifyEmailToken('abc', now)).toBe('verified');
        expect(db.user.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { emailVerified: now } });
        expect(db.emailVerificationToken.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
    });

    it('keeps the original date for an already verified user', async () => {
        db.emailVerificationToken.findUnique.mockResolvedValue(record(new Date(now.getTime() + 1000)));
        db.user.findUnique.mockResolvedValue({ emailVerified: new Date('2026-01-01') });

        expect(await verifyEmailToken('abc', now)).toBe('verified');
        expect(db.user.update).not.toHaveBeenCalled();
    });
});

describe('verificationUrl', () => {
    it('builds the link from NEXTAUTH_URL without a double slash', () => {
        expect(verificationUrl('a+b')).toBe('https://example.test/api/verify-email?token=a%2Bb');
    });
});

describe('isOAuthEmailVerified', () => {
    const githubFetch = (body: unknown, ok = true) =>
        vi.fn().mockResolvedValue({ ok, json: async () => body }) as unknown as typeof fetch;

    it('trusts Google only when it says the email is verified', async () => {
        expect(await isOAuthEmailVerified('google', 'a@x.com', { email_verified: true }, undefined)).toBe(true);
        expect(await isOAuthEmailVerified('google', 'a@x.com', { email_verified: false }, undefined)).toBe(false);
        expect(await isOAuthEmailVerified('google', 'a@x.com', {}, undefined)).toBe(false);
        expect(await isOAuthEmailVerified('google', null, { email_verified: true }, undefined)).toBe(false);
    });

    it('checks GitHub for a verified match of the sign-in email', async () => {
        const emails = [
            { email: 'other@x.com', verified: true },
            { email: 'A@X.com', verified: true },
        ];
        const fetchImpl = githubFetch(emails);
        expect(await isOAuthEmailVerified('github', 'a@x.com', {}, 'tok', fetchImpl)).toBe(true);
        expect(fetchImpl).toHaveBeenCalledWith('https://api.github.com/user/emails', expect.objectContaining({
            headers: expect.objectContaining({ Authorization: 'Bearer tok' }),
        }));
    });

    it('rejects GitHub emails that are unverified, missing or unreadable', async () => {
        expect(await isOAuthEmailVerified('github', 'a@x.com', {}, 'tok',
            githubFetch([{ email: 'a@x.com', verified: false }]))).toBe(false);
        expect(await isOAuthEmailVerified('github', 'a@x.com', {}, 'tok',
            githubFetch([{ email: 'b@x.com', verified: true }]))).toBe(false);
        expect(await isOAuthEmailVerified('github', 'a@x.com', {}, 'tok', githubFetch([], false))).toBe(false);
        expect(await isOAuthEmailVerified('github', 'a@x.com', {}, undefined)).toBe(false);
    });

    it('rejects unknown providers', async () => {
        expect(await isOAuthEmailVerified('facebook', 'a@x.com', { email_verified: true }, 'tok')).toBe(false);
    });
});
