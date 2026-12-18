import prisma from './prismadb';
import { resolveNotificationEmails } from './notificationEmails';

export const SITE_SETTINGS_KEY = 'site';

export async function getSavedNotificationEmails(): Promise<string[]> {
    const settings = await prisma.siteSettings.findUnique({ where: { key: SITE_SETTINGS_KEY }, select: { notificationEmails: true } });
    return settings?.notificationEmails ?? [];
}

/** Addresses for host emails: the saved list, ADMIN_EMAILS, or `fallback` (the listing owner). */
export async function getNotificationEmails(fallback?: string | null): Promise<string[]> {
    return resolveNotificationEmails(await getSavedNotificationEmails(), fallback);
}
