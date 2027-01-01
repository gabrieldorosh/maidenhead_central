import { createHmac } from 'node:crypto';

import prisma from './prismadb';

// Slows down password guessing. Each attempt is counted before the password is
// checked, so many at once can't slip through together, and the count is
// cleared when someone logs in. Emails and IP addresses are stored only as
// keyed hashes and deleted after a day.

const MINUTE = 60 * 1000;
export const LOGIN_LIMITS = {
    perEmailAndIp: { max: 5, windowMs: 15 * MINUTE },
    perIp: { max: 20, windowMs: 15 * MINUTE },
    perEmail: { max: 30, windowMs: 60 * MINUTE },
} as const;

export const TOO_MANY_ATTEMPTS_ERROR = 'Too many attempts. Wait 15 minutes, or reset your password.';

export function loginKey(value: string): string {
    return createHmac('sha256', process.env.NEXTAUTH_SECRET || 'development').update(value.trim().toLowerCase()).digest('hex');
}

type Headers = Record<string, string | string[] | undefined> | undefined;

// Vercel sets both headers itself, so a visitor can't make them up
export function clientIp(headers: Headers): string {
    const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.split(',')[0].trim();
    return first(headers?.['x-real-ip']) || first(headers?.['x-forwarded-for']) || 'unknown';
}

/** Counts this attempt. False if there have been too many, so don't check the password. */
export async function allowLoginAttempt(email: string, ip: string, now = new Date()): Promise<boolean> {
    const emailHash = loginKey(email);
    const ipHash = loginKey(ip);
    const attempt = await prisma.loginAttempt.create({ data: { emailHash, ipHash, createdAt: now }, select: { id: true } });
    const since = (windowMs: number) => ({ gte: new Date(now.getTime() - windowMs) });
    const { perEmailAndIp, perIp, perEmail } = LOGIN_LIMITS;
    const [both, fromIp, forEmail] = await Promise.all([
        prisma.loginAttempt.count({ where: { emailHash, ipHash, createdAt: since(perEmailAndIp.windowMs) } }),
        prisma.loginAttempt.count({ where: { ipHash, createdAt: since(perIp.windowMs) } }),
        prisma.loginAttempt.count({ where: { emailHash, createdAt: since(perEmail.windowMs) } }),
    ]);
    if (both <= perEmailAndIp.max && fromIp <= perIp.max && forEmail <= perEmail.max) return true;
    // Not counted, so trying again too soon doesn't make the wait longer
    await prisma.loginAttempt.deleteMany({ where: { id: attempt.id } });
    return false;
}

// Other forms anyone can send, so one place can't flood an inbox or the hosts
export const REQUEST_LIMITS = {
    signUp: { max: 10, windowMs: 60 * MINUTE },
    passwordReset: { max: 10, windowMs: 60 * MINUTE },
    bookingRequest: { max: 8, windowMs: 60 * MINUTE },
    errorReport: { max: 20, windowMs: 60 * MINUTE },
} as const;

/** Counts one use of a form from this address. False if there have been too many. */
export async function allowFromPlace(form: string, headers: globalThis.Headers, { max, windowMs }: { max: number; windowMs: number }, now = new Date()): Promise<boolean> {
    const ip = clientIp({ 'x-real-ip': headers.get('x-real-ip') ?? undefined, 'x-forwarded-for': headers.get('x-forwarded-for') ?? undefined });
    // Named after the form, so these never count as log-in attempts
    const hash = loginKey(`${form}:${ip}`);
    const used = await prisma.loginAttempt.count({ where: { ipHash: hash, createdAt: { gte: new Date(now.getTime() - windowMs) } } });
    if (used >= max) return false;
    await prisma.loginAttempt.create({ data: { emailHash: hash, ipHash: hash, createdAt: now }, select: { id: true } });
    return true;
}

/** After the right password, or a password reset. */
export async function clearLoginAttempts(email: string): Promise<void> {
    await prisma.loginAttempt.deleteMany({ where: { emailHash: loginKey(email) } });
}

export async function deleteOldLoginAttempts(now = new Date()): Promise<void> {
    await prisma.loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - 24 * 60 * MINUTE) } } });
}
