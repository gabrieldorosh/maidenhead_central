import prisma from './prismadb';
import { RESERVATION_SOURCE } from './reservationSource';
import { addDaysToKey, buildTurnovers, Turnover, turnoverKey, ukDateKey } from './cleaningSchedule';

/**
 * Turnovers for the given listings over the next `days` days (from today, UK
 * time). Pass `null` for all listings (admins).
 */
export async function getTurnovers(listingIds: string[] | null, days: number, now = new Date()): Promise<Turnover[]> {
    if (listingIds && listingIds.length === 0) return [];

    const fromKey = ukDateKey(now);
    const toKey = addDaysToKey(fromKey, days);
    // A little slack either side for time zones; buildTurnovers trims by UK date
    const from = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
    const to = new Date(now.getTime() + (days + 2) * 24 * 60 * 60 * 1000);

    const reservations = await prisma.reservation.findMany({
        where: {
            ...(listingIds ? { listingId: { in: listingIds } } : {}),
            // Check-outs in the window, plus later check-ins to find each "next guests"
            endDate: { gte: from },
            startDate: { lte: new Date(to.getTime() + 60 * 24 * 60 * 60 * 1000) },
            // Blocked dates (maintenance, owner use) have no guests to clean up after
            // (spelled out: a plain "not blocked" filter can skip documents with no source)
            OR: [
                { source: { not: RESERVATION_SOURCE.BLOCKED } },
                { source: { isSet: false } },
                { source: null },
            ],
        },
        select: { listingId: true, startDate: true, endDate: true },
    });

    return buildTurnovers(reservations, fromKey, toKey);
}

export interface AllocatedTurnover extends Turnover {
    key: string;
    cleanerId: string | null;
    note: string | null;
}

/** Adds each clean's allocated cleaner and notes. */
export async function withAssignments(turnovers: Turnover[]): Promise<AllocatedTurnover[]> {
    const keys = turnovers.map(turnoverKey);
    const assignments = keys.length
        ? await prisma.cleanAssignment.findMany({ where: { key: { in: keys } }, select: { key: true, cleanerId: true, note: true } })
        : [];
    const byKey = new Map(assignments.map((a) => [a.key, a]));
    return turnovers.map((t) => {
        const key = turnoverKey(t);
        const assignment = byKey.get(key);
        return { ...t, key, cleanerId: assignment?.cleanerId ?? null, note: assignment?.note ?? null };
    });
}

/** People who can be allocated cleans. */
export function getCleaners() {
    return prisma.user.findMany({
        where: { role: 'cleaner' },
        select: { id: true, name: true, email: true },
        orderBy: { name: 'asc' },
    });
}
