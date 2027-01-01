import { createHash } from 'node:crypto';

import { alertRecipients, describeError, redact, sendAlert } from './alerts';
import { cleanPath } from './cleanPath';
import { plural } from './plural';
import prisma from './prismadb';
import { DAY_MS } from './ukTime';
import { withinTime } from './withinTime';

// Emails us when a visitor gets an error. The first time a fault happens the
// email goes at once; if it keeps happening, the repeats are counted and sent
// together at most once an hour, so one fault can't fill the inbox or use up
// the day's emails that guests' booking emails also come out of.

const HOUR = 60 * 60 * 1000;
export const MAX_NEW_FAULT_EMAILS_PER_DAY = 20; // any more wait for the hourly email
const KEEP_DAYS = 90;
const SUMMARY_JOB = 'error-summary';

export interface ErrorReport {
    what: string; // what the visitor was doing, e.g. "Opening a page"
    page: string; // where, or the address that failed
    message: string;
    device?: string;
}

/** Hides anything that could say who a guest is, or let someone in */
export function hidePersonal(text: string): string {
    return redact(text)
        .replace(/[^\s@"'<>(]+@[^\s@"'<>)]+\.[a-z]{2,}/gi, '[email]')
        .replace(/\b[a-z]{1,2}\d[a-z\d]?\s?\d[a-z]{2}\b/gi, '[postcode]')
        .replace(/https?:\/\/[^\s"')]+/gi, (url) => cleanPath(url))
        .replace(/\+?\d[\d\s()-]{7,}\d/g, '[number]');
}

/** What went wrong, without the data that was being saved: Prisma quotes it in full */
export function safeMessage(error: unknown): string {
    const lines = describeError(error).split('\n').map((line) => line.trim()).filter(Boolean);
    const isPrisma = error instanceof Error && (error.name.startsWith('Prisma') || lines.some((line) => /^Invalid `.*` invocation/.test(line)));
    const kept = isPrisma && lines.length > 2 ? [lines[0], lines[lines.length - 1]] : lines;
    return hidePersonal(kept.join(' ')).slice(0, 300) || 'Unknown error';
}

/** "Safari on iPhone": enough to try it again, too little to tell people apart */
export function deviceName(userAgent: string | null | undefined): string {
    const ua = userAgent ?? '';
    const pick = (list: [RegExp, string][]) => list.find(([pattern]) => pattern.test(ua))?.[1];
    const browser = pick([[/Instagram/, 'Instagram'], [/FBAN|FBAV/, 'Facebook'], [/Edg/, 'Edge'], [/SamsungBrowser/, 'Samsung Internet'],
        [/Firefox|FxiOS/, 'Firefox'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari']]);
    const system = pick([[/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android'], [/Windows/, 'Windows'], [/Mac OS X/, 'Mac'], [/Linux/, 'Linux']]);
    if (/bot|crawl|spider/i.test(ua)) return 'A search engine or other robot';
    return [browser ?? 'Unknown browser', system && `on ${system}`].filter(Boolean).join(' ');
}

/** The same for every visitor who hits the same fault */
const faultId = ({ what, page, message }: ErrorReport) =>
    createHash('sha256').update([what, page, message.replace(/[0-9a-f]{8,}|\d+/gi, '#')].join('|')).digest('hex').slice(0, 32);

const describe = ({ page, message, device }: { page: string; message: string; device?: string | null }) =>
    [`Where: ${page}`, `What went wrong: ${message}`, ...(device ? [`Seen on: ${device}`] : [])];

const notEmailed = { OR: [{ emailedAt: null }, { emailedAt: { isSet: false } }] };

const save = (id: string, report: ErrorReport, now: Date) =>
    prisma.errorReport.upsert({
        where: { id },
        create: { id, ...report, firstAt: now, lastAt: now, count: 1, unsent: 1 },
        update: { lastAt: now, device: report.device, count: { increment: 1 }, unsent: { increment: 1 } },
    });

// For when the database is down, which is when nothing can be counted in it
let lastEmailWithoutDatabase = 0;

/** Notes an error and emails us if it's a new one. Never throws. */
export async function reportError(report: ErrorReport, now = new Date()): Promise<void> {
    console.error(`[visitor error] ${report.what} ${report.page}: ${report.message}`);
    // Test copies of the site don't email anyone
    if (process.env.VERCEL_ENV === 'preview') return;
    try {
        const id = faultId(report);
        // Two at the same moment can both try to create it; the second then counts it
        const saved = await withinTime(save(id, report, now).catch(() => save(id, report, now)), 5000);
        // Quiet for a day: worth its own email again
        const quiet = new Date(now.getTime() - DAY_MS);
        if (saved.emailedAt && saved.emailedAt > quiet) return;

        const emailedToday = await prisma.errorReport.count({ where: { emailedAt: { gte: quiet } } });
        if (emailedToday >= MAX_NEW_FAULT_EMAILS_PER_DAY) return;

        // Marked first, so two at once send one email
        const { count } = await prisma.errorReport.updateMany({
            where: { id, OR: [...notEmailed.OR, { emailedAt: { lte: quiet } }] },
            data: { emailedAt: now, unsent: 0 },
        });
        if (count !== 1) return;
        if (!(await sendAlert(`A visitor got an error: ${report.what}`, describe(report)))) {
            // Goes in the hourly email instead
            await prisma.errorReport.update({ where: { id }, data: { emailedAt: saved.emailedAt, unsent: { increment: saved.unsent } } });
        }
    } catch (error) {
        console.error('Could not save an error report:', error);
        if (now.getTime() - lastEmailWithoutDatabase < HOUR) return;
        lastEmailWithoutDatabase = now.getTime();
        await sendAlert(`A visitor got an error: ${report.what}`, [
            ...describe(report), 'The database may be down. Other errors may be happening that this email does not mention.',
        ]);
    }
}

/** The repeats since the last email, in one. Run by the 15-minute job. */
export async function sendErrorSummary(now = new Date()): Promise<number> {
    await prisma.errorReport.deleteMany({ where: { lastAt: { lt: new Date(now.getTime() - KEEP_DAYS * DAY_MS) } } });

    const last = await prisma.jobRun.findUnique({ where: { id: SUMMARY_JOB } });
    if (last && now.getTime() - last.finishedAt.getTime() < HOUR) return 0;
    const waiting = await prisma.errorReport.findMany({ where: { unsent: { gt: 0 } }, orderBy: { unsent: 'desc' } });
    if (!waiting.length || !alertRecipients().length) return 0;

    const total = waiting.reduce((sum, { unsent }) => sum + unsent, 0);
    const shown = waiting.slice(0, 15);
    const sent = await sendAlert(`${plural(total, 'more visitor error')} since the last email`, [
        ...shown.map((fault) => `${plural(fault.unsent, 'time')}: ${fault.what}, ${fault.page}. ${fault.message}`),
        ...(waiting.length > shown.length ? [`And ${plural(waiting.length - shown.length, 'other fault')}`] : []),
    ]);
    if (!sent) return 0;

    // Taken off rather than set to 0, so any that arrived meanwhile are kept
    for (const { id, unsent } of waiting) {
        await prisma.errorReport.update({ where: { id }, data: { emailedAt: now, unsent: { decrement: unsent } } });
    }
    await prisma.jobRun.upsert({ where: { id: SUMMARY_JOB }, create: { id: SUMMARY_JOB, finishedAt: now }, update: { finishedAt: now } });
    return total;
}
