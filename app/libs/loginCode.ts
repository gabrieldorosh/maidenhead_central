import { randomInt } from 'node:crypto';

import { isAdminUser } from './admin';
import { isDemoMode } from './demo';
import { createLoginCodeEmail } from './hostEmails';
import {
    LOGIN_CODE_EXPIRED, LOGIN_CODE_LENGTH, LOGIN_CODE_NOT_SENT_ERROR, LOGIN_CODE_RECENT, LOGIN_CODE_SENT, WRONG_LOGIN_CODE,
} from './loginCodeMessages';
import { loginKey } from './loginLimit';
import { createMailer } from './mailer';
import prisma from './prismadb';

// Hosts logging in with a password also type a code we email them (#78), so a
// stolen password isn't enough. Google logins skip it: Google does its own checks.
//
// Nobody should be locked out because of us, so if the email service is down
// the password is enough, and HOST_LOGIN_CODES=off turns codes off.

export const LOGIN_CODE_MINUTES = 10;
export const LOGIN_CODE_TRIES = 5;
export const LOGIN_CODE_COOLDOWN_MS = 60 * 1000;
const SEND_TIMEOUT_MS = 10 * 1000;
const RETRY_AFTER_MS = 1200;

type CodeUser = { id: string; name: string | null; email: string | null; role?: string | null; emailVerified: Date | null };

/** The demo's passwords are public and its emails aren't sent, so it has no codes. */
export function needsLoginCode(user: CodeUser): boolean {
    return isAdminUser(user) && !isDemoMode() && process.env.HOST_LOGIN_CODES?.trim().toLowerCase() !== 'off';
}

const hashCode = (userId: string, code: string) => loginKey(`login-code:${userId}:${code}`);
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// "busy" is Resend's sending limit. Someone with a stolen password could use
// that limit up on purpose, so unlike "down" it must never let them in.
async function emailCode(user: CodeUser, code: string): Promise<'sent' | 'busy' | 'down'> {
    const send = async () => {
        let timer: NodeJS.Timeout | undefined;
        try {
            const { error } = await Promise.race([
                createMailer().emails.send({
                    from: `${process.env.EMAIL_FROM_NAME || 'Maidenhead Central'} <${process.env.EMAIL_FROM_ADDRESS}>`,
                    to: [user.email!],
                    subject: `${code} is your Maidenhead Central login code`,
                    html: createLoginCodeEmail(code, LOGIN_CODE_MINUTES),
                }),
                new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Timed out')), SEND_TIMEOUT_MS); }),
            ]);
            if (!error) return 'sent';
            console.error('Login code email error:', error.name, error.message);
            return error.statusCode === 429 || /rate_limit|quota/.test(error.name) ? 'busy' : 'down';
        } catch (error) {
            console.error('Login code email error:', error);
            return 'down';
        } finally {
            clearTimeout(timer);
        }
    };
    const first = await send();
    if (first !== 'busy') return first;
    await wait(RETRY_AFTER_MS);
    return send();
}

/**
 * Call after the right password. Returns if the host may log in; otherwise
 * throws one of the messages in loginCodeMessages.ts for the form to act on.
 */
export async function checkLoginCode(user: CodeUser, typed: string | undefined, now = new Date()): Promise<void> {
    const code = (typed ?? '').replace(/\s/g, '');
    const where = { id: user.id };

    if (code) {
        // Counted before it is checked, so many guesses at once can't slip through
        const { count } = await prisma.loginCode.updateMany({
            where: { ...where, tries: { lt: LOGIN_CODE_TRIES }, expiresAt: { gt: now } },
            data: { tries: { increment: 1 } },
        });
        if (!count) throw new Error(LOGIN_CODE_EXPIRED);
        // Used up as it is checked, so a code works once
        const used = await prisma.loginCode.deleteMany({ where: { ...where, codeHash: hashCode(user.id, code) } });
        if (!used.count) throw new Error(WRONG_LOGIN_CODE);
        return;
    }

    const latest = await prisma.loginCode.findUnique({ where });
    if (latest && latest.tries < LOGIN_CODE_TRIES && now.getTime() - latest.createdAt.getTime() < LOGIN_CODE_COOLDOWN_MS) {
        throw new Error(LOGIN_CODE_RECENT);
    }

    const fresh = String(randomInt(10 ** LOGIN_CODE_LENGTH)).padStart(LOGIN_CODE_LENGTH, '0');
    const data = {
        codeHash: hashCode(user.id, fresh),
        tries: 0,
        createdAt: now,
        expiresAt: new Date(now.getTime() + LOGIN_CODE_MINUTES * 60 * 1000),
    };
    await prisma.loginCode.upsert({ where, create: { ...where, ...data }, update: data });

    const result = await emailCode(user, fresh);
    if (result === 'sent') throw new Error(LOGIN_CODE_SENT);
    await prisma.loginCode.deleteMany({ where });
    if (result === 'busy') throw new Error(LOGIN_CODE_NOT_SENT_ERROR);
    console.error('A host logged in without a code, because emails are not being sent');
}

export async function deleteOldLoginCodes(now = new Date()): Promise<void> {
    await prisma.loginCode.deleteMany({ where: { expiresAt: { lt: now } } });
}
