import { NextResponse } from 'next/server';
import { isAuthorizedCronRequest } from '@/app/libs/cronAuth';
import syncAllCalendars from '@/app/libs/syncAllCalendars';
import { describeError } from '@/app/libs/alerts';

export async function POST(request: Request) {
    if (!isAuthorizedCronRequest(request)) {
        return NextResponse.json({
            error: 'Unauthorized - Invalid or missing authentication token'
        }, { status: 401 });
    }

    try {
        const result = await syncAllCalendars();
        return NextResponse.json(result);
    } catch (error: unknown) {
        console.error('Calendar sync-all error:', error);
        return NextResponse.json({
            error: describeError(error) || 'Internal server error'
        }, { status: 500 });
    }
}
