import { NextResponse } from 'next/server';

import { requireHostRequest } from '@/app/libs/hostBookingRequest';
import { sendCheckInEmailIfDue } from '@/app/libs/checkInEmail';

const reasons: Record<string, string> = {
    'not-accepted': 'This booking is not accepted',
    'not-paid': 'Mark the booking as paid first',
    'no-door-code': 'Set a door code first',
    'too-early': 'The check-in email can only be sent from the morning of check-in day',
    'stay-over': 'This stay has already ended',
    'email-failed': 'The email could not be sent. Please try again or contact the guest directly.',
    'not-found': 'Request not found',
};

/** Host sends (or resends) the guest's check-in email now. */
export async function POST(
    _httpRequest: Request,
    { params }: { params: Promise<{ requestId?: string }> }
) {
    const { request, response } = await requireHostRequest((await params).requestId);
    if (response) return response;

    const result = await sendCheckInEmailIfDue(request.id, { resend: true });
    if (!result.sent) {
        const status = result.reason === 'email-failed' ? 502 : 409;
        return NextResponse.json({ error: reasons[result.reason] || 'Could not send' }, { status });
    }
    return NextResponse.json({ sent: true });
}
