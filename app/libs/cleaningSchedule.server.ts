import prisma from './prismadb';
import { guestStayWhere } from './reservationSource';
import { buildTurnovers, Turnover, turnoverKey } from './cleaningSchedule';
import { addDaysToKey, ukDateKey } from './ukTime';

/**
 * Turnovers for the given listings over the next `days` days (from today, UK
 * time). Pass `null` for all listings (admins).
 */
export async function getTurnovers(listingIds: string[] | null, days: number, now = new Date()): Promise<Turnover[]> {
    const today = ukDateKey(now);
    return getTurnoversBetween(listingIds, today, addDaysToKey(today, days));
}

/** Turnovers over the last `days` days, up to yesterday, newest first. */
export async function getPastTurnovers(days: number, now = new Date()): Promise<Turnover[]> {
    const today = ukDateKey(now);
    return (await getTurnoversBetween(null, addDaysToKey(today, -days), addDaysToKey(today, -1))).reverse();
}

async function getTurnoversBetween(listingIds: string[] | null, fromKey: string, toKey: string): Promise<Turnover[]> {
    if (listingIds && listingIds.length === 0) return [];

    // A little slack either side for time zones; buildTurnovers trims by UK date
    const from = new Date(`${addDaysToKey(fromKey, -2)}T00:00:00Z`);
    const to = new Date(`${addDaysToKey(toKey, 3)}T00:00:00Z`);

    const reservations = await prisma.reservation.findMany({
        where: {
            ...(listingIds ? { listingId: { in: listingIds } } : {}),
            // Check-outs in the window, plus later check-ins to find each "next guests"
            endDate: { gte: from },
            startDate: { lte: new Date(to.getTime() + 60 * 24 * 60 * 60 * 1000) },
            // Blocked dates (maintenance, owner use) have no guests to clean up after
            ...guestStayWhere,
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

/**
 * Pay set on single cleans, by clean key. Kept out of withAssignments, whose
 * cleans are also shown and emailed to cleaners: only hosts see pay.
 */
export async function getOwnPay(keys: string[]): Promise<Record<string, number>> {
    if (!keys.length) return {};
    const assignments = await prisma.cleanAssignment.findMany({
        where: { key: { in: keys }, pay: { gte: 0 } },
        select: { key: true, pay: true },
    });
    return Object.fromEntries(assignments.map((a) => [a.key, a.pay!]));
}

/**
 * People who can be allocated cleans, with their usual pay, and anyone in
 * `alsoIds` who has since left the team but still has cleans to their name.
 */
export async function getCleaners(alsoIds: string[] = []) {
    const people = await prisma.user.findMany({
        where: { OR: [{ role: 'cleaner' }, { id: { in: alsoIds } }] },
        select: { id: true, name: true, email: true, role: true, cleanerPay: true },
        orderBy: { name: 'asc' },
    });
    return people.map((p) => ({ id: p.id, name: p.name || p.email || 'Cleaner', pay: p.cleanerPay, left: p.role !== 'cleaner' }));
}
