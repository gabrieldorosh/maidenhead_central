import { createHash, randomBytes } from 'node:crypto';
import { Resend } from 'resend';

import prisma from './prismadb';
import { createVerifyEmailEmail } from './emailTemplates';

// Email verification for email-and-password accounts. Google and GitHub
// sign-ins count as verified when the provider says the address is verified.

export const VERIFICATION_TOKEN_TTL_HOURS = 24;
// Don't send another link if one went out this recently (stops a script
// that knows the password from flooding someone's inbox)
export const VERIFICATION_RESEND_COOLDOWN_MS = 60 * 1000;

export { EMAIL_NOT_VERIFIED_ERROR, VERIFICATION_EMAIL_FAILED_ERROR } from './emailVerificationMessages';

const siteUrl = () => (process.env.NEXTAUTH_URL || 'https://maidenhead-central.vercel.app').replace(/\/$/, '');
const from = () => `${process.env.EMAIL_FROM_NAME || 'Maidenhead Central'} <${process.env.EMAIL_FROM_ADDRESS}>`;

export function hashVerificationToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
}

export function verificationUrl(token: string): string {
    return `${siteUrl()}/api/verify-email?token=${encodeURIComponent(token)}`;
}

/** Replaces any earlier links for this user with a new one and returns the raw token. */
export async function createVerificationToken(userId: string, now = new Date()): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await prisma.emailVerificationToken.deleteMany({ where: { userId } });
    await prisma.emailVerificationToken.create({
        data: {
            userId,
            tokenHash: hashVerificationToken(token),
            expiresAt: new Date(now.getTime() + VERIFICATION_TOKEN_TTL_HOURS * 60 * 60 * 1000),
            createdAt: now,
        },
    });
    return token;
}

export type SendVerificationResult = { sent: true } | { sent: false; reason: 'cooldown' | 'email-failed' };

/** Emails a fresh verification link, unless one was sent in the last minute. */
export async function sendVerificationEmail(
    user: { id: string; email: string; name?: string | null },
    now = new Date()
): Promise<SendVerificationResult> {
    const latest = await prisma.emailVerificationToken.findFirst({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
    });
    if (latest && now.getTime() - latest.createdAt.getTime() < VERIFICATION_RESEND_COOLDOWN_MS) {
        return { sent: false, reason: 'cooldown' };
    }

    const fromAddress = process.env.EMAIL_FROM_ADDRESS;
    if (!process.env.RESEND_API_KEY || !fromAddress) {
        console.error('Verification email error: RESEND_API_KEY or EMAIL_FROM_ADDRESS is not set');
        return { sent: false, reason: 'email-failed' };
    }

    const token = await createVerificationToken(user.id, now);

    try {
        const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
            from: from(),
            to: [user.email],
            subject: 'Confirm your email - Maidenhead Central',
            html: createVerifyEmailEmail({
                name: user.name,
                verifyUrl: verificationUrl(token),
                expiresInHours: VERIFICATION_TOKEN_TTL_HOURS,
            }),
        });
        if (error) throw error;
        return { sent: true };
    } catch (error) {
        // Shows in Vercel's logs, e.g. an unverified sending domain in Resend
        console.error('Verification email error:', JSON.stringify(error));
        // Let them ask again straight away
        await prisma.emailVerificationToken.deleteMany({ where: { userId: user.id } });
        return { sent: false, reason: 'email-failed' };
    }
}

export type VerifyResult = 'verified' | 'expired' | 'invalid';

/** Marks the email as verified if the token is valid. Each link works once. */
export async function verifyEmailToken(token: string | null | undefined, now = new Date()): Promise<VerifyResult> {
    if (!token || token.length > 200) return 'invalid';

    const record = await prisma.emailVerificationToken.findUnique({
        where: { tokenHash: hashVerificationToken(token) },
    });
    if (!record) return 'invalid';

    if (record.expiresAt.getTime() <= now.getTime()) {
        await prisma.emailVerificationToken.deleteMany({ where: { id: record.id } });
        return 'expired';
    }

    // Keep the first verification date if they were already verified
    const user = await prisma.user.findUnique({ where: { id: record.userId }, select: { emailVerified: true } });
    if (!user) return 'invalid';
    if (!user.emailVerified) {
        await prisma.user.update({ where: { id: record.userId }, data: { emailVerified: now } });
    }
    await prisma.emailVerificationToken.deleteMany({ where: { userId: record.userId } });
    return 'verified';
}

type OAuthProfile = { email?: string | null; email_verified?: boolean | string | null } | undefined;

/**
 * Whether Google or GitHub has verified this sign-in's email. Google says so
 * in the profile; GitHub needs a call to its emails API.
 */
export async function isOAuthEmailVerified(
    provider: string,
    email: string | null | undefined,
    profile: OAuthProfile,
    accessToken: string | undefined,
    fetchImpl: typeof fetch = fetch
): Promise<boolean> {
    if (!email) return false;

    if (provider === 'google') {
        return profile?.email_verified === true || profile?.email_verified === 'true';
    }

    if (provider === 'github') {
        if (!accessToken) return false;
        try {
            const res = await fetchImpl('https://api.github.com/user/emails', {
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    Accept: 'application/vnd.github+json',
                    'User-Agent': 'maidenhead-central',
                },
            });
            if (!res.ok) return false;
            const emails = (await res.json()) as { email?: string; verified?: boolean }[];
            return Array.isArray(emails) && emails.some(
                (e) => e.verified === true && e.email?.toLowerCase() === email.toLowerCase()
            );
        } catch (error) {
            console.error('GitHub email check failed:', error);
            return false;
        }
    }

    return false;
}
