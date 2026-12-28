import { escapeHtml } from './bookingRules';
import { button, emailPage } from './emailTemplates';
import type { ScheduleChanges, Turnover } from './cleaningSchedule';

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
    const note = t.note ? `<br><span style="color: #2b3550;">Note: ${escapeHtml(t.note)}</span>` : '';
    return `<strong>${escapeHtml(formatKey(t.checkOut))}</strong>: ${escapeHtml(titles[t.listingId] ?? 'Property')} (${next})${note}`;
}

function section(title: string, items: string[]): string {
    if (items.length === 0) return '';
    return `<h2 style="margin: 22px 0 4px 0; font-size: 15px; font-weight: 700; color: #0d1b3a;">${title}</h2><ul style="margin: 0; padding-left: 20px; font-size: 14px; color: #2b3550;">${items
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
    const list = (cleans: Turnover[] = []) => cleans.map((t) => describe(t, titles));
    const [title, intro, body] = firstSchedule
        ? ['Your cleaning schedule',
            `here are your upcoming cleans. We'll email you whenever a booking is added, changed or cancelled.${firstSchedule.length ? '' : ' No cleans are booked yet.'}`,
            section('Upcoming cleans', list(firstSchedule))]
        : ['Your cleaning schedule has changed',
            "here's what is different.",
            `${section('New cleans', list(changes?.added))}${section('Cancelled cleans', list(changes?.removed).map((clean) => `<s>${clean}</s>`))}${
                section('Next arrival changed', list(changes?.changed.map(({ after }) => after)))}`];
    return emailPage(title, `Hi ${escapeHtml(name || 'there')}, ${intro}`, `${body}
                    ${button(scheduleUrl, 'See the full schedule')}`);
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
    const intro = cleans.length
        ? `here ${cleans.length === 1 ? 'is your clean' : 'are your cleans'} for ${escapeHtml(period)}.`
        : `you have no cleans for ${escapeHtml(period)}.`;
    return emailPage('Your cleans', `Hi ${escapeHtml(name || 'there')}, ${intro}`, `${section('Cleans', cleans.map((t) => describe(t, titles)))}
                    ${button(scheduleUrl, 'See the full schedule')}`);
}
