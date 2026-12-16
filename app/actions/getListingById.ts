import prisma from '../libs/prismadb';

interface IParams {
    listingId?: string;
}

interface IOptions {
    // Only for admin pages: the calendar feed URL and iCal export token are secrets
    includePrivate?: boolean;
}

export default async function getListingById(
    params: IParams,
    options: IOptions = {}
) {
    try {
        const { listingId } = params;

        // Don't need to check anything as this is not an API route
        // listingId can be used directly.

        const listing = await prisma.listing.findUnique({
            where: {
                id: listingId
            },
            include: {
                // Only public fields: this is sent to every visitor
                user: {
                    select: { id: true, name: true, image: true }
                }
            }
        });

        if (!listing) {
            throw new Error('Listing not found');
        }

        return {
            ...listing,
            icsUrl: options.includePrivate ? listing.icsUrl : null,
            icalExportToken: options.includePrivate ? listing.icalExportToken : null,
            createdAt: listing.createdAt.toISOString(),
            lastIcsSyncAt: listing.lastIcsSyncAt?.toISOString() || null,
        };
    } catch (error: unknown) {
        // Narrow down the error type
        if (error instanceof Error) {
            throw new Error(error.message);
        }
        // Otherwise
        throw new Error('An unknown error occurred');
    }
}

