import prisma from './prismadb';
import { HostReview, PublicReview, stayMonth } from './reviews';

type Row = { id: string; name: string; rating: number; text: string; stayedAt: Date };
const publicReview = ({ id, name, rating, text, stayedAt }: Row): PublicReview => ({ id, name, rating, text, stayed: stayMonth(stayedAt) });

/** Every review guests can see for a home, newest first. */
export async function getPublicReviews(listingId: string): Promise<PublicReview[]> {
    const rows = await prisma.review.findMany({
        where: { listingId, OR: [{ hiddenReason: null }, { hiddenReason: { isSet: false } }] },
        orderBy: { createdAt: 'desc' },
    });
    // The id is also the booking's, so visitors get a plain number instead
    return rows.map((row, index) => ({ ...publicReview(row), id: String(rows.length - index) }));
}

export async function getHostReviews(listingId: string): Promise<HostReview[]> {
    const rows = await prisma.review.findMany({ where: { listingId }, orderBy: { createdAt: 'desc' } });
    return rows.map((row) => ({ ...publicReview(row), hiddenReason: row.hiddenReason }));
}

/** The booking a guest can review: accepted, and started its last day. */
export async function reviewableStay(requestId: string, now = new Date()) {
    const booking = await prisma.bookingRequest.findUnique({
        where: { id: requestId },
        select: {
            id: true, status: true, guestName: true, startDate: true, endDate: true,
            listing: { select: { id: true, title: true, slug: true, imageSrc: true } },
        },
    });
    return booking && booking.status === 'ACCEPTED' && booking.endDate <= now ? booking : null;
}
