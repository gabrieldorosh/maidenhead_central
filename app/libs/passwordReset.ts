import bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'node:crypto';

import { createMailer } from '@/app/libs/mailer';
import { siteUrl } from '@/app/libs/siteUrl';

import { clearLoginAttempts } from './loginLimit';
import { passwordProblem } from './passwordRules';
import prisma from './prismadb';
import { createPasswordResetEmail } from './emailTemplates';

// "Forgot password". The link works once,
// for an hour. Only a hash of the token is stored, so a database leak
// doesn't hand out working links. Accounts made with Google have no password
// yet; they get the same link, so they can add one (the link proves they own
// the inbox) and still sign in with Google as before.

export const RESET_TOKEN_TTL_MINUTES = 60;
export const RESET_COOLDOWN_MS = 60 * 1000;

const from = () => `${process.env.EMAIL_FROM_NAME || 'Maidenhead Central'} <${process.env.EMAIL_FROM_ADDRESS}>`;

export function hashResetToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
}

export function resetUrl(token: string): string {
    return `${siteUrl()}/reset-password?token=${encodeURIComponent(token)}`;
}

export type ResetRequestResult = 'sent' | 'no-account' | 'cooldown' | 'email-failed';

/**
 * Emails a reset link if there's an account for this address. The caller shows the same message whatever happens, so the form
 * can't be used to find out who has an account.
 */
export async function requestPasswordReset(rawEmail: string, now = new Date()): Promise<ResetRequestResult> {
    const email = rawEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return 'no-account';

    const user = await prisma.user.findFirst({
        where: { email: { equals: email, mode: 'insensitive' } },
        select: { id: true, email: true, name: true, hashedPassword: true },
    });
    if (!user?.email) return 'no-account';
    const hasPassword = Boolean(user.hashedPassword);

    const latest = await prisma.passwordResetToken.findFirst({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
    });
    if (latest && now.getTime() - latest.createdAt.getTime() < RESET_COOLDOWN_MS) return 'cooldown';

    const token = randomBytes(32).toString('base64url');
    await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
    await prisma.passwordResetToken.create({
        data: {
            userId: user.id,
            tokenHash: hashResetToken(token),
            expiresAt: new Date(now.getTime() + RESET_TOKEN_TTL_MINUTES * 60 * 1000),
            createdAt: now,
        },
    });

    try {
        const { error } = await createMailer().emails.send({
            from: from(),
            to: [user.email],
            subject: hasPassword ? 'Reset your password - Maidenhead Central' : 'Set a password - Maidenhead Central',
            html: createPasswordResetEmail({ name: user.name, resetUrl: resetUrl(token), expiresInMinutes: RESET_TOKEN_TTL_MINUTES, hasPassword }),
        });
        if (error) throw error;
        return 'sent';
    } catch (error) {
        console.error('Password reset email error:', JSON.stringify(error));
        await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
        return 'email-failed';
    }
}

export type ResetResult = 'reset' | 'expired' | 'invalid' | 'weak-password';

/** Sets a new password if the token is valid, then uses the token up. */
export async function resetPassword(token: unknown, password: unknown, now = new Date()): Promise<ResetResult> {
    if (typeof token !== 'string' || !token || token.length > 200) return 'invalid';
    if (typeof password !== 'string' || passwordProblem(password)) return 'weak-password';

    const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashResetToken(token) } });
    if (!record) return 'invalid';
    if (record.expiresAt.getTime() <= now.getTime()) {
        await prisma.passwordResetToken.deleteMany({ where: { id: record.id } });
        return 'expired';
    }

    // Use the token up first, so the same link can't set two passwords
    const { count } = await prisma.passwordResetToken.deleteMany({ where: { id: record.id } });
    if (count !== 1) return 'invalid';

    const user = await prisma.user.findUnique({ where: { id: record.userId }, select: { email: true, emailVerified: true } });
    if (!user) return 'invalid';

    await prisma.user.update({
        where: { id: record.userId },
        data: {
            hashedPassword: await bcrypt.hash(password, 12),
            // Logs out every device that was logged in before now
            passwordChangedAt: now,
            // Opening the link proves they own the inbox
            ...(user.emailVerified ? {} : { emailVerified: now }),
        },
    });
    await prisma.passwordResetToken.deleteMany({ where: { userId: record.userId } });
    if (user.email) await clearLoginAttempts(user.email);
    return 'reset';
}
