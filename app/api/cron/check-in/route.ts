import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { sendCheckInEmailIfDue, sendHostReminderIfDue, sendNoDoorCodeAlertIfDue } from '@/app/libs/checkInEmail';
import { settleOpenCardPayments } from '@/app/libs/cardPayments.server';
import { COOLDOWN, syncAllIfStale } from '@/app/libs/calendarFreshness';
import { deleteOldLoginAttempts } from '@/app/libs/loginLimit';
import { sendPaymentOverdueNoticeIfDue } from '@/app/libs/paymentOverdue';
import { PAYMENT_STATUS } from '@/app/libs/payments';
import { sendStayEmailIfDue } from '@/app/libs/stayEmails.server';
import { PRE_ARRIVAL_DAYS } from '@/app/libs/stayEmails';

export const dynamic = 'force-dynamic';

// Run every morning by Vercel Cron (vercel.json), which is dependable, and by
// GitHub Actions (check-in.yml), which is asked for every 15 minutes but often
// skips hours. So nothing here relies on a second run the same day: emails due
// later today are handed to Resend with a send time. It:
// - sends hosts a reminder to set the lockbox, from the day before check-in;
// - queues guests' check-in emails for 30 minutes before check-in, or sends them if that has passed;
// - tells hosts about paid guests with no door code, and payments past their date;
// - checks card payments that were started but not confirmed;
// - sends the stay emails: 8 days before, the evening before check-out, and a thank-you after;
// - checks Airbnb calendars that haven't been checked for half an hour.
export async function GET(request: Request) {
    // Vercel sends "Authorization: Bearer $CRON_SECRET". Switch to the shared
    // helper in app/libs/cronAuth.ts once PR #84 is merged.
    const secret = process.env.CRON_SECRET || process.env.CRON_SECRET_TOKEN;
    const provided = request.headers.get('authorization')?.replace(/^Bearer /, '');
    if (!secret || provided !== secret) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const now = new Date();

    // Card payments SumUp couldn't tell us about, before anyone is called late
    const cardPayments = await settleOpenCardPayments(now);

    // Tell the hosts about payments past their date. Never cancelled automatically.
    const unpaid = await prisma.bookingRequest.findMany({
        where: { status: 'ACCEPTED', paymentStatus: PAYMENT_STATUS.AWAITING, paymentDueAt: { lt: now }, endDate: { gt: now } },
        select: { id: true },
    });
    let overdueNotices = 0;
    for (const { id } of unpaid) {
        if (await sendPaymentOverdueNoticeIfDue(id, now)) overdueNotices++;
    }
    const soon = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);

    const upcoming = await prisma.bookingRequest.findMany({
        where: { status: 'ACCEPTED', startDate: { lte: soon }, endDate: { gt: now } },
        select: { id: true },
    });

    let reminders = 0;
    let checkInEmails = 0;
    let checkInEmailsQueued = 0;
    let noCodeAlerts = 0;
    for (const { id } of upcoming) {
        if (await sendHostReminderIfDue(id, now)) reminders++;
        const checkIn = await sendCheckInEmailIfDue(id, { now });
        if (checkIn.sent) checkInEmails++;
        else if (checkIn.reason === 'scheduled') checkInEmailsQueued++;
        if (await sendNoDoorCodeAlertIfDue(id, now)) noCodeAlerts++;
    }

    // Paid stays from 8 days ahead until a few days after check-out
    const DAY = 24 * 60 * 60 * 1000;
    const stays = await prisma.bookingRequest.findMany({
        where: {
            status: 'ACCEPTED',
            paymentStatus: PAYMENT_STATUS.PAID,
            startDate: { lte: new Date(now.getTime() + (PRE_ARRIVAL_DAYS + 1) * DAY) },
            endDate: { gte: new Date(now.getTime() - 3 * DAY) },
        },
        select: { id: true },
    });
    const stayEmails = { 'pre-arrival': 0, 'checkout-reminder': 0, 'thank-you': 0 };
    for (const { id } of stays) {
        for (const kind of Object.keys(stayEmails) as (keyof typeof stayEmails)[]) {
            if (await sendStayEmailIfDue(kind, id, now)) stayEmails[kind]++;
        }
    }

    // Last, so a slow Airbnb never holds up a guest's email
    const calendars = await syncAllIfStale(COOLDOWN.timer, now);
    await deleteOldLoginAttempts(now);

    return NextResponse.json({ checked: upcoming.length, reminders, checkInEmails, checkInEmailsQueued, noCodeAlerts, cardPayments, overdueNotices, stayEmails, calendars });
}
