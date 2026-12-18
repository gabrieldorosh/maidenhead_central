import { NextResponse } from 'next/server';
import { isAuthorizedCronRequest } from '@/app/libs/cronAuth';
import syncAllCalendars from '@/app/libs/syncAllCalendars';
import { describeError, sendAlert } from '@/app/libs/alerts';

// Always run on request; never serve a cached response to the cron.
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    if (!isAuthorizedCronRequest(request)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        // Run the sync directly rather than calling /api/calendar/sync-all
        // over HTTP, which depended on NEXTAUTH_URL being correct.
        const result = await syncAllCalendars();

        return NextResponse.json({
            success: true,
            timestamp: new Date().toISOString(),
            ...result
        });
    } catch (error: unknown) {
        console.error('Cron job failed:', error);
        await sendAlert('Daily calendar sync crashed', [describeError(error)]);
        return NextResponse.json({
            success: false,
            error: describeError(error),
            timestamp: new Date().toISOString()
        }, { status: 500 });
    }
}
