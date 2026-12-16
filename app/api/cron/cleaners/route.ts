import { NextResponse } from 'next/server';
import { Resend } from 'resend';

import prisma from '@/app/libs/prismadb';
import { getTurnovers } from '@/app/libs/cleaningSchedule.server';
import { hasChanges, NOTIFY_DAYS_AHEAD, scheduleChangesSince, Turnover, ukDateKey } from '@/app/libs/cleaningSchedule';
import { createCleanerScheduleEmail } from '@/app/libs/cleanerEmails';

export const dynamic = 'force-dynamic';

const resend = new Resend(process.env.RESEND_API_KEY);

// Vercel Cron calls this daily (see vercel.json). Each cleaner gets an email
// when cleans at their properties are added, cancelled or the next arrival
// moves, whatever caused it (website booking, Airbnb sync, host change).
export async function GET(request: Request) {
    // Vercel sends "Authorization: Bearer $CRON_SECRET". Switch to the shared
    // helper in app/libs/cronAuth.ts once PR #84 is merged.
    const secret = process.env.CRON_SECRET || process.env.CRON_SECRET_TOKEN;
    const provided = request.headers.get('authorization')?.replace(/^Bearer /, '');
    if (!secret || provided !== secret) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const now = new Date();
    const todayKey = ukDateKey(now);
    const siteUrl = (process.env.NEXTAUTH_URL || 'https://maidenhead-central.vercel.app').replace(/\/$/, '');

    const cleaners = await prisma.user.findMany({
        where: { role: 'cleaner', email: { not: null } },
        select: { id: true, name: true, email: true, cleanerListingIds: true, cleanerScheduleSnapshot: true },
    });

    const listings = await prisma.listing.findMany({ select: { id: true, title: true } });
    const titles = Object.fromEntries(listings.map((l) => [l.id, l.title]));

    let emailed = 0;
    for (const cleaner of cleaners) {
        try {
            const schedule = await getTurnovers(cleaner.cleanerListingIds, NOTIFY_DAYS_AHEAD, now);
            const previous: Turnover[] | null = cleaner.cleanerScheduleSnapshot
                ? JSON.parse(cleaner.cleanerScheduleSnapshot.fingerprint)
                : null;

            const changes = previous ? scheduleChangesSince(previous, schedule, todayKey) : null;
            if (changes && !hasChanges(changes)) continue;

            const { error } = await resend.emails.send({
                from: `${process.env.EMAIL_FROM_NAME} <${process.env.EMAIL_FROM_ADDRESS}>`,
                to: [cleaner.email!],
                subject: previous ? 'Your cleaning schedule has changed' : 'Your cleaning schedule',
                html: createCleanerScheduleEmail({
                    name: cleaner.name,
                    titles,
                    scheduleUrl: `${siteUrl}/cleaning`,
                    firstSchedule: previous ? undefined : schedule,
                    changes: changes ?? undefined,
                }),
            });
            if (error) throw error;

            // Only remember what we told them once the email has gone
            const fingerprint = JSON.stringify(schedule);
            await prisma.cleanerScheduleSnapshot.upsert({
                where: { userId: cleaner.id },
                create: { userId: cleaner.id, fingerprint, sentAt: now },
                update: { fingerprint, sentAt: now },
            });
            emailed++;
        } catch (error) {
            console.error(`Cleaner schedule email failed for ${cleaner.id}:`, error);
        }
    }

    return NextResponse.json({ cleaners: cleaners.length, emailed });
}
