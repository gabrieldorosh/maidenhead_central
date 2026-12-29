import { siteUrl } from '@/app/libs/siteUrl';
import { NextResponse } from 'next/server';
import { sendEmail } from '@/app/libs/sendEmail';

import { isAuthorizedCronRequest } from '@/app/libs/cronAuth';
import prisma from '@/app/libs/prismadb';
import { getTurnovers, withAssignments } from '@/app/libs/cleaningSchedule.server';
import { hasChanges, NOTIFY_DAYS_AHEAD, scheduleChangesSince, Turnover } from '@/app/libs/cleaningSchedule';
import { ukDateKey } from '@/app/libs/ukTime';
import { createCleanerScheduleEmail } from '@/app/libs/cleanerEmails';
import { forEachSafely, runJob } from '@/app/libs/jobRuns';

export const dynamic = 'force-dynamic';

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
    if (!isAuthorizedCronRequest(request)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const now = new Date();
    const todayKey = ukDateKey(now);
    let emailed = 0;

    // The hosts are alerted if any cleaner couldn't be emailed; it's tried again tomorrow
    const { errors, cleaners } = await runJob('cleaners', {
        cleaners: async () => {
            const cleaners = await prisma.user.findMany({
                where: { role: 'cleaner', email: { not: null } },
                select: { id: true, name: true, email: true, cleanerScheduleSnapshot: true },
            });
            const listings = await prisma.listing.findMany({ select: { id: true, title: true } });
            const titles = Object.fromEntries(listings.map((l) => [l.id, l.title]));
            const allocated = await withAssignments(await getTurnovers(null, NOTIFY_DAYS_AHEAD, now));

            await forEachSafely(cleaners, async (cleaner) => {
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
                    return;
                }

                const changes = scheduleChangesSince(previous, schedule, todayKey);
                if (!hasChanges(changes)) return;

                await sendEmail({
                    to: [cleaner.email!],
                    subject: 'Your cleaning schedule has changed',
                    html: createCleanerScheduleEmail({
                        name: cleaner.name,
                        titles,
                        scheduleUrl: `${siteUrl()}/cleaning`,
                        changes,
                    }),
                });

                // Only remember what we told them once the email has gone
                await prisma.cleanerScheduleSnapshot.upsert({
                    where: { userId: cleaner.id },
                    create: { userId: cleaner.id, fingerprint, sentAt: now },
                    update: { fingerprint, sentAt: now },
                });
                emailed++;
            });
            return cleaners.length;
        },
    }, now);

    return NextResponse.json({ cleaners, emailed, errors }, { status: errors.length ? 500 : 200 });
}
