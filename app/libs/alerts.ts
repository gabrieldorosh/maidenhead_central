import { Resend } from 'resend';

// Error alerts by email (#69). Sent to ALERT_EMAILS (comma-separated), or
// ADMIN_EMAILS if that isn't set. Never throws: a failed alert must not
// break the thing that was reporting a failure.

const escape = (value: string) =>
    value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function alertRecipients(env: Record<string, string | undefined> = process.env): string[] {
    return (env.ALERT_EMAILS || env.ADMIN_EMAILS || '')
        .split(',')
        .map((email) => email.trim())
        .filter((email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
}

export function describeError(error: unknown): string {
    if (error instanceof Error) return error.message || error.name;
    if (typeof error === 'string') return error;
    try {
        return JSON.stringify(error);
    } catch {
        return String(error);
    }
}

// Strips things that look like secrets (URL tokens, keys) from alert text
export function redact(text: string): string {
    return text
        .replace(/([?&](?:s|t|token|key|secret|sig|signature)=)[^&\s"']+/gi, '$1[redacted]')
        .replace(/(mongodb(?:\+srv)?:\/\/)[^@\s]+@/gi, '$1[redacted]@')
        .replace(/\bre_[A-Za-z0-9_]{8,}\b/g, 're_[redacted]');
}

export function buildAlertHtml(subject: string, details: string[]): string {
    const items = details.map((line) => `<li>${escape(redact(line))}</li>`).join('');
    return `<p><strong>${escape(redact(subject))}</strong></p>${items ? `<ul>${items}</ul>` : ''}<p style="color:#5b6475">Sent by Maidenhead Central at ${new Date().toISOString()}. Check the Vercel logs for full details.</p>`;
}

export async function sendAlert(subject: string, details: string[] = []): Promise<boolean> {
    console.error(`[alert] ${subject}`, details.map(redact));

    const to = alertRecipients();
    if (to.length === 0 || !process.env.RESEND_API_KEY) return false;

    try {
        const resend = new Resend(process.env.RESEND_API_KEY);
        const { error } = await resend.emails.send({
            from: `${process.env.EMAIL_FROM_NAME || 'Maidenhead Central'} <${process.env.EMAIL_FROM_ADDRESS}>`,
            to,
            subject: `[Alert] ${redact(subject)}`,
            html: buildAlertHtml(subject, details),
        });
        if (error) throw error;
        return true;
    } catch (error) {
        console.error('Alert email failed:', error);
        return false;
    }
}
