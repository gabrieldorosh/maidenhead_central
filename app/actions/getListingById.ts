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

        // Unknown or malformed IDs show "Listing not found" instead of an error page
        if (!listingId || !/^[a-f0-9]{24}$/i.test(listingId)) {
            return null;
        }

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
            return null;
        }

        return {
            ...listing,
            icsUrl: options.includePrivate ? listing.icsUrl : null,
            icalExportToken: options.includePrivate ? listing.icalExportToken : null,
            createdAt: listing.createdAt.toISOString(),
            lastIcsSyncAt: listing.lastIcsSyncAt?.toISOString() || null,
            // Sync status is for admins only
            lastIcsSyncSummary: options.includePrivate ? listing.lastIcsSyncSummary : null,
            lastIcsSyncError: options.includePrivate ? listing.lastIcsSyncError : null,
            lastIcsSyncErrorAt: options.includePrivate ? listing.lastIcsSyncErrorAt?.toISOString() || null : null,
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

