import { createMailer } from '@/app/libs/mailer';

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
        const { error } = await createMailer().emails.send({
            from: `${process.env.EMAIL_FROM_NAME || 'Maidenhead Central'} <${process.env.EMAIL_FROM_ADDRESS}>`,
            to,
            subject,
            html,
        });
        if (error) throw error;
        return true;
    } catch (error) {
        console.error(`Host email failed (${subject}):`, error);
        return false;
    }
}
