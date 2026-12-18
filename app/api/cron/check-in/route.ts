import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { sendCheckInEmailIfDue, sendHostReminderIfDue } from '@/app/libs/checkInEmail';
import { autoCancelIfOverdue } from '@/app/libs/autoCancel';
import { PAYMENT_STATUS } from '@/app/libs/payments';

export const dynamic = 'force-dynamic';

// Called every 15 minutes by GitHub Actions (.github/workflows/check-in.yml),
// and every morning by Vercel Cron as a backup (see vercel.json). It sends:
// - hosts a reminder to set the lockbox, from the day before check-in;
// - guests their check-in email from 30 minutes before check-in, if paid and a code is set;
// - cancels unpaid bookings past their payment deadline (PAYMENT_DEADLINE_DAYS).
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

    return NextResponse.json({ checked: upcoming.length, reminders, checkInEmails, cancelled });
}
