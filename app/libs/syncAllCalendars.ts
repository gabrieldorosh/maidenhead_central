import prisma from '@/app/libs/prismadb';
import calendarSync from '@/app/libs/calendarSync';
import { describeError, sendAlert } from '@/app/libs/alerts';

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
            await calendarSync({
                listingId: listing.id,
                icsUrl: listing.icsUrl!
            });

            await prisma.listing.update({
                where: { id: listing.id },
                data: { lastIcsSyncAt: new Date() }
            });

            results.push({
                listingId: listing.id,
                title: listing.title,
                status: 'success'
            });
            successCount++;
        } catch (error: any) {
            console.error(`Failed to sync listing ${listing.id}:`, error);
            results.push({
                listingId: listing.id,
                title: listing.title,
                status: 'error',
                error: error.message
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
