import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    userFindFirst: vi.fn(), userFindUnique: vi.fn(), userUpdate: vi.fn(),
    tokenFindFirst: vi.fn(), tokenFindUnique: vi.fn(), tokenCreate: vi.fn(), tokenDeleteMany: vi.fn(),
    send: vi.fn(),
}));
vi.mock('./prismadb', () => ({
    default: {
        user: { findFirst: mocks.userFindFirst, findUnique: mocks.userFindUnique, update: mocks.userUpdate },
        passwordResetToken: { findFirst: mocks.tokenFindFirst, findUnique: mocks.tokenFindUnique, create: mocks.tokenCreate, deleteMany: mocks.tokenDeleteMany },
    },
}));
vi.mock('./loginLimit', () => ({ clearLoginAttempts: vi.fn() }));
vi.mock('@/app/libs/mailer', () => ({ createMailer: () => ({ emails: { send: mocks.send } }) }));

import { hashResetToken, requestPasswordReset, resetPassword } from './passwordReset';

const now = new Date('2027-01-10T12:00:00Z');

describe('requestPasswordReset', () => {
    beforeEach(() => {
        Object.values(mocks).forEach((m) => m.mockReset());
        mocks.userFindFirst.mockResolvedValue({ id: 'u1', email: 'jane@example.test', name: 'Jane', hashedPassword: 'hash' });
        mocks.tokenFindFirst.mockResolvedValue(null);
        mocks.tokenDeleteMany.mockResolvedValue({ count: 0 });
        mocks.send.mockResolvedValue({ error: null });
    });

    it('emails a one-hour link and stores only its hash', async () => {
        expect(await requestPasswordReset(' Jane@Example.test ', now)).toBe('sent');
        const saved = mocks.tokenCreate.mock.calls[0][0].data;
        const link = mocks.send.mock.calls[0][0].html as string;
        const token = decodeURIComponent(/reset-password\?token=([^"&<]+)/.exec(link)![1]);
        expect(saved.tokenHash).toBe(hashResetToken(token));
        expect(saved.tokenHash).not.toBe(token);
        expect(saved.expiresAt).toEqual(new Date('2027-01-10T13:00:00Z'));
        expect(mocks.send.mock.calls[0][0].to).toEqual(['jane@example.test']);
    });

    it('sends nothing for unknown emails', async () => {
        mocks.userFindFirst.mockResolvedValueOnce(null);
        expect(await requestPasswordReset('who@example.test', now)).toBe('no-account');
        expect(mocks.send).not.toHaveBeenCalled();
    });

    it('lets Google-only accounts set a password', async () => {
        mocks.userFindFirst.mockResolvedValueOnce({ id: 'u2', email: 'g@example.test', name: null, hashedPassword: null });
        expect(await requestPasswordReset('g@example.test', now)).toBe('sent');
        const sent = mocks.send.mock.calls[0][0];
        expect(sent.subject).toMatch(/Set a password/);
        expect(sent.html).toMatch(/signed up with Google/);
        expect(sent.html).toMatch(/reset-password\?token=/);
    });

    it('waits a minute between emails', async () => {
        mocks.tokenFindFirst.mockResolvedValue({ createdAt: new Date(now.getTime() - 30_000) });
        expect(await requestPasswordReset('jane@example.test', now)).toBe('cooldown');
        expect(mocks.send).not.toHaveBeenCalled();
    });
});

describe('resetPassword', () => {
    beforeEach(() => {
        Object.values(mocks).forEach((m) => m.mockReset());
        mocks.tokenFindUnique.mockResolvedValue({ id: 't1', userId: 'u1', expiresAt: new Date(now.getTime() + 60_000) });
        mocks.tokenDeleteMany.mockResolvedValue({ count: 1 });
        mocks.userFindUnique.mockResolvedValue({ emailVerified: null });
    });

    it('sets the new password, confirms the email and uses the link up', async () => {
        expect(await resetPassword('tok', 'a-new-password', now)).toBe('reset');
        const data = mocks.userUpdate.mock.calls[0][0].data;
        expect(data.hashedPassword).toMatch(/^\$2[aby]\$/);
        expect(data.emailVerified).toEqual(now);
        expect(data.passwordChangedAt).toEqual(now); // logs out other devices
        expect(mocks.tokenDeleteMany).toHaveBeenCalledWith({ where: { id: 't1' } });
    });

    it('refuses short passwords, unknown and expired links', async () => {
        expect(await resetPassword('tok', 'short', now)).toBe('weak-password');
        mocks.tokenFindUnique.mockResolvedValueOnce(null);
        expect(await resetPassword('tok', 'a-new-password', now)).toBe('invalid');
        mocks.tokenFindUnique.mockResolvedValueOnce({ id: 't1', userId: 'u1', expiresAt: new Date(now.getTime() - 1) });
        expect(await resetPassword('tok', 'a-new-password', now)).toBe('expired');
        expect(mocks.userUpdate).not.toHaveBeenCalled();
    });

    it('lets a link set only one password', async () => {
        mocks.tokenDeleteMany.mockResolvedValueOnce({ count: 0 });
        expect(await resetPassword('tok', 'a-new-password', now)).toBe('invalid');
        expect(mocks.userUpdate).not.toHaveBeenCalled();
    });
});
