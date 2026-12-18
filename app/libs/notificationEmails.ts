// Who gets the host emails (new booking requests, lockbox reminders, booking
// cancelled for non-payment). Set by admins on the Team page; until then, the
// ADMIN_EMAILS env var (Gabe and the owner).

export const MAX_NOTIFICATION_EMAILS = 10;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function adminEmailsFromEnv(env: Record<string, string | undefined> = process.env): string[] {
    return tidyEmails((env.ADMIN_EMAILS || '').split(','));
}

// Trimmed, lowercased, de-duplicated; invalid entries dropped
export function tidyEmails(emails: unknown[]): string[] {
    const seen = new Set<string>();
    for (const raw of emails) {
        if (typeof raw !== 'string') continue;
        const email = raw.trim().toLowerCase();
        if (EMAIL.test(email)) seen.add(email);
    }
    return Array.from(seen);
}

// Saved list, else ADMIN_EMAILS, else the listing owner's address
export function resolveNotificationEmails(saved: string[] | null | undefined, fallback: string | null | undefined, env: Record<string, string | undefined> = process.env): string[] {
    const list = saved && saved.length ? saved : adminEmailsFromEnv(env);
    if (list.length) return list;
    return fallback ? [fallback] : [];
}

type Result = { ok: true; emails: string[] } | { ok: false; error: string };

export function validateNotificationEmails(input: unknown): Result {
    if (!Array.isArray(input)) return { ok: false, error: 'Send a list of email addresses' };
    const bad = input.find((e) => typeof e !== 'string' || !EMAIL.test(e.trim()));
    if (bad !== undefined) return { ok: false, error: `"${String(bad)}" isn't an email address` };
    const emails = tidyEmails(input);
    if (emails.length === 0) return { ok: false, error: 'Keep at least one address' };
    if (emails.length > MAX_NOTIFICATION_EMAILS) return { ok: false, error: `Up to ${MAX_NOTIFICATION_EMAILS} addresses` };
    return { ok: true, emails };
}
