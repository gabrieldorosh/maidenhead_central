import { after, NextResponse } from 'next/server';

import { settleCardPayments } from '@/app/libs/cardPayments.server';
import { requestIdFromPayToken } from '@/app/libs/payLink';

/**
 * SumUp calls this when a checkout changes. Its messages aren't signed, so
 * nothing in them is used: we ask SumUp's API what happened. An error answer
 * makes SumUp try again later.
 */
export async function POST(_request: Request, { params }: { params: Promise<{ token: string }> }) {
    const requestId = requestIdFromPayToken((await params).token);
    if (!requestId) return new NextResponse(null, { status: 404 });
    try {
        await settleCardPayments(requestId, { defer: after });
        return new NextResponse(null, { status: 204 });
    } catch (error) {
        console.error('SumUp update error:', error);
        return new NextResponse(null, { status: 503 });
    }
}
