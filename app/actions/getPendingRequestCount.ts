import prisma from '@/app/libs/prismadb';
import { manageableListingWhere } from '@/app/libs/admin';

// Booking requests waiting for a host's answer, for the badge on "Bookings"
export default async function getPendingRequestCount(user: { id: string; isAdmin?: boolean } | null | undefined) {
    if (!user?.isAdmin) return 0;
    try {
        return await prisma.bookingRequest.count({
            where: { status: 'PENDING', listing: manageableListingWhere(user) },
        });
    } catch {
        // A badge isn't worth breaking every page for
        return 0;
    }
}
