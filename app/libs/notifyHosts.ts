import { createMailer } from '@/app/libs/mailer';

import { getNotificationEmails } from './notificationEmails.server';

/** Emails the hosts on the Team page's list. Returns false if it couldn't; never throws. */
export async function notifyHosts(subject: string, html: string, fallback?: string | null): Promise<boolean> {
    try {
        const to = await getNotificationEmails(fallback);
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
