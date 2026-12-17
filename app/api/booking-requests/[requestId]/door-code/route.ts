import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { requireHostRequest } from '@/app/libs/hostBookingRequest';
import { decryptDoorCode, encryptDoorCode, generateDoorCode, normaliseDoorCode } from '@/app/libs/doorCode';
import { sendCheckInEmailIfDue } from '@/app/libs/checkInEmail';

const noStore = { 'Cache-Control': 'no-store' };

/** Host views the door code. */
export async function GET(
    _httpRequest: Request,
    { params }: { params: Promise<{ requestId?: string }> }
) {
    const { request, response } = await requireHostRequest((await params).requestId);
    if (response) return response;

    if (!request.doorCodeEncrypted) {
        return NextResponse.json({ code: null }, { headers: noStore });
    }
    try {
        return NextResponse.json({ code: decryptDoorCode(request.doorCodeEncrypted) }, { headers: noStore });
    } catch (error) {
        console.error('Door code decrypt error:', error);
        return NextResponse.json({ error: 'Could not read the door code. Is DOOR_CODE_SECRET set?' }, { status: 500 });
    }
}

/**
 * Host sets the door code: { generate: true } or { code: "1234" }.
 * If the booking is paid and it's check-in day, the guest's email goes now.
 */
export async function PUT(
    httpRequest: Request,
    { params }: { params: Promise<{ requestId?: string }> }
) {
    const { request, response } = await requireHostRequest((await params).requestId);
    if (response) return response;

    if (request.status !== 'ACCEPTED') {
        return NextResponse.json({ error: 'Door codes can only be set for accepted bookings' }, { status: 409 });
    }

    const body = await httpRequest.json().catch(() => ({}));
    const code = body?.generate === true ? generateDoorCode() : normaliseDoorCode(body?.code);
    if (!code) {
        return NextResponse.json({ error: 'Enter a code of 3 to 12 letters or numbers' }, { status: 400 });
    }

    let doorCodeEncrypted: string;
    try {
        doorCodeEncrypted = encryptDoorCode(code);
    } catch (error) {
        console.error('Door code encrypt error:', error);
        return NextResponse.json({ error: 'Door codes are not set up yet: DOOR_CODE_SECRET is missing' }, { status: 500 });
    }

    await prisma.bookingRequest.update({
        where: { id: request.id },
        data: { doorCodeEncrypted, doorCodeSetAt: new Date() },
    });

    // If the guest already has their check-in email, it holds the old code: send it again
    const alreadySent = !!request.checkInEmailSentAt;
    const checkIn = await sendCheckInEmailIfDue(request.id, { resend: alreadySent });

    return NextResponse.json(
        { code, checkInEmailSent: checkIn.sent, guestHasOldCode: alreadySent && !checkIn.sent },
        { headers: noStore }
    );
}
