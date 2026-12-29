import { createMailer } from './mailer';

interface Email {
    to: string[];
    subject: string;
    html: string;
    replyTo?: string[];
    scheduledAt?: string; // to send later today, as an ISO time
}

/** The sender on every email, e.g. "Maidenhead Central <bookings@…>". */
export const emailFrom = () => `${process.env.EMAIL_FROM_NAME || 'Maidenhead Central'} <${process.env.EMAIL_FROM_ADDRESS}>`;

/** Sends one email from the site and returns its id. Throws if it couldn't be sent. */
export async function sendEmail(email: Email): Promise<string | undefined> {
    const { data, error } = await createMailer().emails.send({ from: emailFrom(), ...email });
    if (error) throw error;
    return data?.id;
}
