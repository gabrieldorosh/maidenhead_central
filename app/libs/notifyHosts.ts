import { sendEmail } from '@/app/libs/sendEmail';

import { getNotificationEmails } from './notificationEmails.server';

/**
 * Emails the hosts on the Team page's list. Returns false if it couldn't; never throws.
 * `except` leaves out the host who did what the email is about.
 */
export async function notifyHosts(subject: string, html: string, fallback?: string | null, except?: string | null): Promise<boolean> {
    try {
        const skip = except?.trim().toLowerCase();
        const to = (await getNotificationEmails(fallback)).filter((email) => email.trim().toLowerCase() !== skip);
        if (!to.length) return false;
        await sendEmail({
            to,
            subject,
            html,
        });
        return true;
    } catch (error) {
        console.error(`Host email failed (${subject}):`, error);
        return false;
    }
}
