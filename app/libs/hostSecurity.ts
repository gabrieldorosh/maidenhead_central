import { isAdminUser, isCleanerUser } from './admin';
import { createNewHostEmail, createNewLoginEmail } from './hostEmails';
import { loginKey } from './loginLimit';
import { createMailer } from './mailer';
import { notifyHosts } from './notifyHosts';
import prisma from './prismadb';

// Hosts and cleaners can see guests' details and door codes, so they log in
// again every two weeks, wherever they left themselves logged in.
export const STAFF_SESSION_DAYS = 14;
const MAX_KNOWN_DEVICES = 20;

type SessionUser = { role?: string | null; email?: string | null; emailVerified?: Date | null; passwordChangedAt?: Date | null };

/** False if the login is too old for a host, or from before the password was changed. */
export function isLoginStillValid(user: SessionUser, signedInAt: number | undefined, now = new Date()): boolean {
    const signedIn = signedInAt ?? 0;
    if (user.passwordChangedAt && signedIn < user.passwordChangedAt.getTime()) return false;
    if (isAdminUser(user) || isCleanerUser(user)) {
        return now.getTime() - signedIn < STAFF_SESSION_DAYS * 24 * 60 * 60 * 1000;
    }
    return true;
}

// The browser and system without version numbers, so updates don't look like a new device
export function deviceKey(userAgent: string): string {
    return loginKey(userAgent.replace(/[\d._]+/g, ''));
}

/** Emails a host when their password is used on a browser it hasn't been used on before. Never throws. */
export async function noticeNewDevice(
    user: { id: string; name: string | null; email: string | null; role?: string | null; emailVerified: Date | null; knownDevices: string[] },
    userAgent: string
): Promise<void> {
    try {
        if (!isAdminUser(user) || !user.email) return;
        const key = deviceKey(userAgent);
        if (user.knownDevices.includes(key)) return;
        await prisma.user.update({
            where: { id: user.id },
            data: { knownDevices: [...user.knownDevices, key].slice(-MAX_KNOWN_DEVICES) },
        });
        const { error } = await createMailer().emails.send({
            from: `${process.env.EMAIL_FROM_NAME || 'Maidenhead Central'} <${process.env.EMAIL_FROM_ADDRESS}>`,
            to: [user.email],
            subject: 'New login to your Maidenhead Central account',
            html: createNewLoginEmail(user.name),
        });
        if (error) throw error;
    } catch (error) {
        console.error('New login email error:', error);
    }
}

/** Tells every host when someone gains host access, in case it wasn't meant. */
export async function noticeNewHost(added: { name: string | null; email: string | null }, by: { name?: string | null; email?: string | null }): Promise<void> {
    await notifyHosts(
        `${added.name || added.email} is now a host`,
        createNewHostEmail(added, by.name || by.email || 'A host')
    );
}
