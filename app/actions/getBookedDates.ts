import prisma from '@/app/libs/prismadb';
import { BookedDates } from '@/app/types';
import { DAY_MS } from '@/app/libs/ukTime';

// A home's booked dates from now on. Only dates: this goes to every visitor,
// and reservations hold prices, guest names and notes.
export default async function getBookedDates(listingId: string, now = new Date()): Promise<BookedDates[]> {
    const reservations = await prisma.reservation.findMany({
        // A day's slack, for time zones
        where: { listingId, endDate: { gte: new Date(now.getTime() - DAY_MS) } },
        select: { startDate: true, endDate: true },
        orderBy: { startDate: 'asc' },
    });
    return reservations.map(({ startDate, endDate }) => ({ startDate: startDate.toISOString(), endDate: endDate.toISOString() }));
}
