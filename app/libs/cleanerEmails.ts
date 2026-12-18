import type { ScheduleChanges, Turnover } from './cleaningSchedule';

const escape = (value: string) =>
    value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const formatKey = (dateKey: string) =>
    new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
        .format(new Date(`${dateKey}T12:00:00Z`));

function describe(t: Turnover & { note?: string | null }, titles: Record<string, string>): string {
    const next = t.kind === 'refresh'
        ? 'refresh clean, guests are staying'
        : t.sameDay
            ? 'next guests arrive the same day'
            : t.nextCheckIn
                ? `next guests arrive ${formatKey(t.nextCheckIn)}`
                : 'no next booking yet';
    const note = t.note ? `<br><span style="color: #2b3550;">Note: ${escape(t.note)}</span>` : '';
    return `<strong>${escape(formatKey(t.checkOut))}</strong>: ${escape(titles[t.listingId] ?? 'Property')} (${next})${note}`;
}

function section(title: string, items: string[]): string {
    if (items.length === 0) return '';
    return `<h2 style="font-size: 17px; margin: 20px 0 8px 0;">${title}</h2><ul style="margin: 0; padding-left: 20px;">${items
        .map((item) => `<li style="margin: 4px 0;">${item}</li>`)
        .join('')}</ul>`;
}

interface CleanerScheduleEmailProps {
    name: string | null;
    titles: Record<string, string>;
    scheduleUrl: string;
    // First email: the whole upcoming schedule. Afterwards: only what changed.
    firstSchedule?: Turnover[];
    changes?: ScheduleChanges;
}

// Tells a cleaner about their schedule, or what changed in it (#63).
export function createCleanerScheduleEmail({ name, titles, scheduleUrl, firstSchedule, changes }: CleanerScheduleEmailProps): string {
    const greeting = `Hi ${escape(name || 'there')},`;
    const body = firstSchedule
        ? `<p>Here are your upcoming cleans. We'll email you whenever a booking is added, changed or cancelled.</p>${
            firstSchedule.length
                ? section('Upcoming cleans', firstSchedule.map((t) => describe(t, titles)))
                : '<p>No cleans are booked yet.</p>'
        }`
        : `<p>Your cleaning schedule has changed.</p>${section(
            'New cleans',
            (changes?.added ?? []).map((t) => describe(t, titles))
        )}${section(
            'Cancelled cleans',
            (changes?.removed ?? []).map((t) => `<s>${describe(t, titles)}</s>`)
        )}${section(
            'Next arrival changed',
            (changes?.changed ?? []).map(({ after }) => describe(after, titles))
        )}`;

    return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>Cleaning schedule</title></head>
<body style="margin: 0; padding: 24px; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #0d1b3a;">
    <div style="max-width: 600px; margin: 0 auto;">
        <h1 style="font-size: 22px; margin: 0 0 12px 0;">Cleaning schedule</h1>
        <p>${greeting}</p>
        ${body}
        <p style="margin-top: 24px;"><a href="${escape(scheduleUrl)}">See the full schedule</a></p>
    </div>
</body>
</html>`;
}

interface CleanerAllocationEmailProps {
    name: string | null;
    titles: Record<string, string>;
    scheduleUrl: string;
    period: string; // e.g. "the next 7 days", or "this clean"
    cleans: (Turnover & { note?: string | null })[];
}

// Sent when the host chooses to send a cleaner their cleans: one clean, a
// week, a month...
export function createCleanerAllocationEmail({ name, titles, scheduleUrl, period, cleans }: CleanerAllocationEmailProps): string {
    return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>Your cleans</title></head>
<body style="margin: 0; padding: 24px; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #0d1b3a;">
    <div style="max-width: 600px; margin: 0 auto;">
        <h1 style="font-size: 22px; margin: 0 0 12px 0;">Your cleans</h1>
        <p>Hi ${escape(name || 'there')},</p>
        ${cleans.length
            ? `<p>Here ${cleans.length === 1 ? 'is your clean' : 'are your cleans'} for ${escape(period)}.</p>${section('Cleans', cleans.map((t) => describe(t, titles)))}`
            : `<p>You have no cleans for ${escape(period)}.</p>`}
        <p style="margin-top: 24px;"><a href="${escape(scheduleUrl)}">See your full schedule</a></p>
    </div>
</body>
</html>`;
}
