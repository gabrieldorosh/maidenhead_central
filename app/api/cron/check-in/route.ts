import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { sendCheckInEmailIfDue, sendHostReminderIfDue } from '@/app/libs/checkInEmail';
import { autoCancelIfOverdue } from '@/app/libs/autoCancel';
import { PAYMENT_STATUS } from '@/app/libs/payments';
import { sendStayEmailIfDue } from '@/app/libs/stayEmails.server';
import { PRE_ARRIVAL_DAYS } from '@/app/libs/stayEmails';

export const dynamic = 'force-dynamic';

// Called every 15 minutes by GitHub Actions (.github/workflows/check-in.yml),
// and every morning by Vercel Cron as a backup (see vercel.json). It sends:
// - hosts a reminder to set the lockbox, from the day before check-in;
// - guests their check-in email from 30 minutes before check-in, if paid and a code is set;
// - cancels unpaid bookings past their payment deadline (PAYMENT_DEADLINE_DAYS);
// - guests the stay emails: 8 days before, the evening before check-out, and a thank-you after.
export async function GET(request: Request) {
    // Vercel sends "Authorization: Bearer $CRON_SECRET". Switch to the shared
    // helper in app/libs/cronAuth.ts once PR #84 is merged.
    const secret = process.env.CRON_SECRET || process.env.CRON_SECRET_TOKEN;
    const provided = request.headers.get('authorization')?.replace(/^Bearer /, '');
    if (!secret || provided !== secret) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const now = new Date();

    // Cancel overdue unpaid bookings first so their dates are freed
    const overdue = await prisma.bookingRequest.findMany({
        where: { status: 'ACCEPTED', paymentStatus: PAYMENT_STATUS.AWAITING, paymentDueAt: { lt: now } },
        select: { id: true },
    });
    let cancelled = 0;
    for (const { id } of overdue) {
        if (await autoCancelIfOverdue(id, now)) cancelled++;
    }
    const soon = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);

    const upcoming = await prisma.bookingRequest.findMany({
        where: { status: 'ACCEPTED', startDate: { lte: soon }, endDate: { gt: now } },
        select: { id: true },
    });

    let reminders = 0;
    let checkInEmails = 0;
    for (const { id } of upcoming) {
        if (await sendHostReminderIfDue(id, now)) reminders++;
        if ((await sendCheckInEmailIfDue(id, { now })).sent) checkInEmails++;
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

    return NextResponse.json({ checked: upcoming.length, reminders, checkInEmails, cancelled, stayEmails });
}
