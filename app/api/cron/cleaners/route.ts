import { NextResponse } from 'next/server';
import { Resend } from 'resend';

import prisma from '@/app/libs/prismadb';
import { getTurnovers, withAssignments } from '@/app/libs/cleaningSchedule.server';
import { hasChanges, NOTIFY_DAYS_AHEAD, scheduleChangesSince, Turnover, ukDateKey } from '@/app/libs/cleaningSchedule';
import { createCleanerScheduleEmail } from '@/app/libs/cleanerEmails';

export const dynamic = 'force-dynamic';

const resend = new Resend(process.env.RESEND_API_KEY);

// Vercel Cron calls this daily (see vercel.json). Each cleaner gets an email
// when cleans allocated to them are added, cancelled or the next arrival
// moves, whatever caused it (website booking, Airbnb sync, host change).
// The host sends whole schedules by hand from /cleaning; this only follows up
// on changes. Snapshots from before allocation (no version) are replaced
// without an email, so nobody is told their old cleans were cancelled.
const SNAPSHOT_VERSION = 2;

function readSnapshot(fingerprint: string | undefined): Turnover[] | null {
    if (!fingerprint) return null;
    try {
        const parsed = JSON.parse(fingerprint);
        return parsed && parsed.v === SNAPSHOT_VERSION && Array.isArray(parsed.cleans) ? parsed.cleans : null;
    } catch {
        return null;
    }
}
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
        select: { id: true, name: true, email: true, cleanerScheduleSnapshot: true },
    });

    const listings = await prisma.listing.findMany({ select: { id: true, title: true } });
    const titles = Object.fromEntries(listings.map((l) => [l.id, l.title]));

    const allocated = await withAssignments(await getTurnovers(null, NOTIFY_DAYS_AHEAD, now));

    let emailed = 0;
    for (const cleaner of cleaners) {
        try {
            // Cleans at any home that are allocated to this cleaner
            const schedule: Turnover[] = allocated
                .filter((t) => t.cleanerId === cleaner.id)
                .map(({ listingId, checkOut, nextCheckIn, sameDay, kind, note }) => ({ listingId, checkOut, nextCheckIn, sameDay, ...(kind ? { kind } : {}), note } as Turnover));
            const fingerprint = JSON.stringify({ v: SNAPSHOT_VERSION, cleans: schedule });
            const previous = readSnapshot(cleaner.cleanerScheduleSnapshot?.fingerprint);

            if (!previous) {
                // First run for this cleaner: remember, don't email (the host sends schedules)
                await prisma.cleanerScheduleSnapshot.upsert({
                    where: { userId: cleaner.id },
                    create: { userId: cleaner.id, fingerprint, sentAt: now },
                    update: { fingerprint, sentAt: now },
                });
                continue;
            }

            const changes = scheduleChangesSince(previous, schedule, todayKey);
            if (!hasChanges(changes)) continue;

            const { error } = await resend.emails.send({
                from: `${process.env.EMAIL_FROM_NAME} <${process.env.EMAIL_FROM_ADDRESS}>`,
                to: [cleaner.email!],
                subject: 'Your cleaning schedule has changed',
                html: createCleanerScheduleEmail({
                    name: cleaner.name,
                    titles,
                    scheduleUrl: `${siteUrl}/cleaning`,
                    changes,
                }),
            });
            if (error) throw error;

            // Only remember what we told them once the email has gone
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
