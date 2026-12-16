import { NextResponse } from 'next/server';
import { isAuthorizedCronRequest } from '@/app/libs/cronAuth';
import syncAllCalendars from '@/app/libs/syncAllCalendars';

export async function POST(request: Request) {
    if (!isAuthorizedCronRequest(request)) {
        return NextResponse.json({
            error: 'Unauthorized - Invalid or missing authentication token'
        }, { status: 401 });
    }

    try {
        const result = await syncAllCalendars();
        return NextResponse.json(result);
    } catch (error: any) {
        console.error('Calendar sync-all error:', error);
        return NextResponse.json({
            error: error.message || 'Internal server error'
        }, { status: 500 });
    }
}
