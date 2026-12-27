import { NextResponse } from 'next/server';

import { startCardPayment } from '@/app/libs/cardPayments.server';
import { requestIdFromPayToken } from '@/app/libs/payLink';
import prisma from '@/app/libs/prismadb';

/** The guest chose "Pay by card" on their payment page: returns SumUp's page to send them to. */
export async function POST(_request: Request, { params }: { params: Promise<{ token: string }> }) {
    const requestId = requestIdFromPayToken((await params).token);
    if (!requestId || !(await prisma.bookingRequest.findUnique({ where: { id: requestId }, select: { id: true } }))) {
        return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }
    const result = await startCardPayment(requestId);
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ url: result.url });
}
