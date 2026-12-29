import prisma from './prismadb';
import { SITE_SETTINGS_KEY } from './notificationEmails.server';

/**
 * The number paid guests can ring about their stay, as typed on the Team page,
 * or null. It goes in their emails and door code text, never on the website.
 */
export async function getArrivalPhone(): Promise<string | null> {
    try {
        const saved = await prisma.siteSettings.findUnique({ where: { key: SITE_SETTINGS_KEY }, select: { arrivalPhone: true } });
        return saved?.arrivalPhone || null;
    } catch (error) {
        // An email without the number is better than no email
        console.error('Could not load the arrival phone number', error);
        return null;
    }
}
