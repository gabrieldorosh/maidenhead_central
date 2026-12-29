import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { requireHostRequest } from '@/app/libs/hostBookingRequest';

/** Host says whether this was a practice booking: { practice: boolean }. Those don't count towards the reply time. */
export async function PUT(
    httpRequest: Request,
    { params }: { params: Promise<{ requestId?: string }> }
) {
    const { request, response } = await requireHostRequest((await params).requestId);
    if (response) return response;

    const body = await httpRequest.json().catch(() => ({}));
    if (typeof body?.practice !== 'boolean') {
        return NextResponse.json({ error: 'Say whether this was a practice booking' }, { status: 400 });
    }
    await prisma.bookingRequest.update({ where: { id: request.id }, data: { practice: body.practice } });
    return NextResponse.json({ practice: body.practice });
}
