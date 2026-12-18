import prisma from '@/app/libs/prismadb';
import calendarSync from '@/app/libs/calendarSync';
import { describeError, sendAlert } from '@/app/libs/alerts';
import { recordSyncFailure, recordSyncSuccess } from '@/app/libs/calendarSyncStatus.server';

export default async function syncAllCalendars() {
    const listingsWithIcs = await prisma.listing.findMany({
        where: {
            icsUrl: {
                not: null
            }
        },
        select: {
            id: true,
            icsUrl: true,
            title: true
        }
    });

    if (listingsWithIcs.length === 0) {
        return {
            message: 'No listings with ICS URLs found',
            results: [],
            synced: 0,
            failed: 0
        };
    }

    const results = [];
    let successCount = 0;
    let errorCount = 0;

    for (const listing of listingsWithIcs) {
        try {
            const counts = await calendarSync({
                listingId: listing.id,
                icsUrl: listing.icsUrl!
            });

            await recordSyncSuccess(listing.id, counts);

            results.push({
                listingId: listing.id,
                title: listing.title,
                status: 'success'
            });
            successCount++;
        } catch (error: unknown) {
            console.error(`Failed to sync listing ${listing.id}:`, error);
            await recordSyncFailure(listing.id, error);
            results.push({
                listingId: listing.id,
                title: listing.title,
                status: 'error',
                error: describeError(error)
            });
            errorCount++;
        }
    }

    if (errorCount > 0) {
        await sendAlert(
            `Calendar sync failed for ${errorCount} of ${listingsWithIcs.length} listing(s)`,
            results
                .filter((r) => r.status === 'error')
                .map((r) => `${r.title}: ${describeError(r.error)}`)
        );
    }

    return {
        message: `Sync completed: ${successCount} successful, ${errorCount} failed`,
        results,
        synced: successCount,
        failed: errorCount
    };
}
