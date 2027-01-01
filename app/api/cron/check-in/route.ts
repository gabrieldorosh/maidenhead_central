import { NextResponse } from 'next/server';

import { isAuthorizedCronRequest } from '@/app/libs/cronAuth';
import prisma from '@/app/libs/prismadb';
import { sendCheckInEmailIfDue, sendHostReminderIfDue, sendNoDoorCodeAlertIfDue } from '@/app/libs/checkInEmail';
import { checkTextsArrived } from '@/app/libs/checkInText';
import { settleOpenCardPayments } from '@/app/libs/cardPayments.server';
import { COOLDOWN, syncAllIfStale } from '@/app/libs/calendarFreshness';
import { sendErrorSummary } from '@/app/libs/errorReports';
import { deleteOldLoginCodes } from '@/app/libs/loginCode';
import { deleteOldLoginAttempts } from '@/app/libs/loginLimit';
import { sendPaymentOverdueNoticeIfDue } from '@/app/libs/paymentOverdue';
import { PAYMENT_STATUS } from '@/app/libs/payments';
import { sendStayEmailIfDue } from '@/app/libs/stayEmails.server';
import { PRE_ARRIVAL_DAYS } from '@/app/libs/stayEmails';
import { ensureIndexes } from '@/app/libs/dbIndexes';
import { forEachSafely, runJob } from '@/app/libs/jobRuns';
import { sendPendingRequestEmails } from '@/app/libs/requestEmails.server';

export const dynamic = 'force-dynamic';

// Run every 15 minutes by Vercel Cron (vercel.json). Emails due later today are
// still handed to Resend with a send time, so they go out on the minute and a
// missed run doesn't matter. It:
// - sends hosts a reminder to set the lockbox, from the day before check-in;
// - queues guests' check-in emails for 30 minutes before check-in, or sends them if that has passed;
// - texts guests their door code at that time, if texts are on, and checks the texts arrived;
// - tells hosts about paid guests with no door code, and payments past their date;
// - checks card payments that were started but not confirmed;
// - sends the stay emails: 8 days before, the evening before check-out, and a thank-you after;
// - sends request emails that failed the first time;
// - emails us about errors visitors keep getting;
// - checks Airbnb calendars that haven't been checked for half an hour.
export async function GET(request: Request) {
    if (!isAuthorizedCronRequest(request)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const now = new Date();
    const DAY = 24 * 60 * 60 * 1000;

    const counts = { overdueNotices: 0, reminders: 0, checkInEmails: 0, checkInEmailsQueued: 0, noCodeAlerts: 0 };
    const stayEmails = { 'pre-arrival': 0, 'checkout-reminder': 0, 'thank-you': 0 };

    const { errors, ...results } = await runJob<Record<string, unknown>>('check-in', {
        indexes: () => ensureIndexes(now),
        // Request emails that couldn't be sent when the guest pressed Send
        requestEmails: () => sendPendingRequestEmails(now),
        // Card payments SumUp couldn't tell us about, before anyone is called late
        cardPayments: () => settleOpenCardPayments(now),
        // Tell the hosts about payments past their date. Never cancelled automatically.
        overdue: async () => {
            const unpaid = await prisma.bookingRequest.findMany({
                where: { status: 'ACCEPTED', paymentStatus: PAYMENT_STATUS.AWAITING, paymentDueAt: { lt: now }, endDate: { gt: now } },
                select: { id: true },
            });
            await forEachSafely(unpaid, async ({ id }) => { if (await sendPaymentOverdueNoticeIfDue(id, now)) counts.overdueNotices++; });
        },
        checked: async () => {
            const upcoming = await prisma.bookingRequest.findMany({
                where: { status: 'ACCEPTED', startDate: { lte: new Date(now.getTime() + 2 * DAY) }, endDate: { gt: now } },
                select: { id: true },
            });
            // The guest's own email first: it matters most
            await forEachSafely(upcoming, async ({ id }) => {
                const checkIn = await sendCheckInEmailIfDue(id, { now });
                if (checkIn.sent) counts.checkInEmails++;
                else if (checkIn.reason === 'scheduled') counts.checkInEmailsQueued++;
            });
            await forEachSafely(upcoming, async ({ id }) => {
                if (await sendHostReminderIfDue(id, now)) counts.reminders++;
                if (await sendNoDoorCodeAlertIfDue(id, now)) counts.noCodeAlerts++;
            });
            return upcoming.length;
        },
        // Door code texts that haven't been confirmed as delivered
        texts: () => checkTextsArrived(now),
        // Paid stays from 8 days ahead until a few days after check-out
        stays: async () => {
            const stays = await prisma.bookingRequest.findMany({
                where: {
                    status: 'ACCEPTED',
                    paymentStatus: PAYMENT_STATUS.PAID,
                    startDate: { lte: new Date(now.getTime() + (PRE_ARRIVAL_DAYS + 1) * DAY) },
                    endDate: { gte: new Date(now.getTime() - 3 * DAY) },
                },
                select: { id: true },
            });
            await forEachSafely(stays, async ({ id }) => {
                for (const kind of Object.keys(stayEmails) as (keyof typeof stayEmails)[]) {
                    if (await sendStayEmailIfDue(kind, id, now)) stayEmails[kind]++;
                }
            });
        },
        // Last, so a slow Airbnb never holds up a guest's email
        calendars: () => syncAllIfStale(COOLDOWN.timer, now),
        // Errors visitors keep getting, at most once an hour
        errorSummary: () => sendErrorSummary(now),
        oldLogins: () => deleteOldLoginAttempts(now),
        oldLoginCodes: () => deleteOldLoginCodes(now),
    }, now);

    return NextResponse.json({ ...results, ...counts, stayEmails, errors }, { status: errors.length ? 500 : 200 });
}
