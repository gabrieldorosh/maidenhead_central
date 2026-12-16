import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { sendCheckInEmailIfDue, sendHostReminderIfDue } from '@/app/libs/checkInEmail';

export const dynamic = 'force-dynamic';

// Vercel Cron calls this every morning (see vercel.json). It sends:
// - hosts a reminder to set the lockbox, from the day before check-in;
// - guests their check-in email on check-in day, if paid and a code is set.
export async function GET(request: Request) {
    // Vercel sends "Authorization: Bearer $CRON_SECRET". Switch to the shared
    // helper in app/libs/cronAuth.ts once PR #84 is merged.
    const secret = process.env.CRON_SECRET || process.env.CRON_SECRET_TOKEN;
    const provided = request.headers.get('authorization')?.replace(/^Bearer /, '');
    if (!secret || provided !== secret) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const now = new Date();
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

    return NextResponse.json({ checked: upcoming.length, reminders, checkInEmails });
}
