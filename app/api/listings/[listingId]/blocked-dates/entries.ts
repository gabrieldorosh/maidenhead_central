import { NextResponse } from 'next/server';

import { DatesTakenError, isWriteConflict } from '@/app/libs/holdDates';
import { validateManualEntry } from '@/app/libs/manualReservation';

// Shared by adding (route.ts) and editing ([reservationId]/route.ts) dates by hand

export const ENTRY_FIELDS = { id: true, source: true, startDate: true, endDate: true, totalPrice: true, guestName: true, note: true, websiteOnly: true } as const;

/** What to store for the dates sent, or a 400 response. */
export async function readEntry(request: Request) {
    const body = await request.json().catch(() => null);
    const result = validateManualEntry(body && typeof body === 'object' ? body : {});
    if (!result.ok) return { response: NextResponse.json({ error: result.error }, { status: 400 }) };
    const { source, startDate, endDate, totalPrice, guestName, note, websiteOnly } = result.entry;
    return { entry: { source, startDate, endDate, totalPrice, guestName, note, websiteOnly } };
}

export function saveFailed(error: unknown) {
    if (error instanceof DatesTakenError) {
        return NextResponse.json({ error: 'Some of those dates are already booked or blocked. Check Reservations.' }, { status: 409 });
    }
    if (isWriteConflict(error)) {
        return NextResponse.json({ error: 'Someone else just changed this calendar. Try again.' }, { status: 409 });
    }
    if ((error as { code?: string } | null)?.code === 'P2025') {
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    console.error('Failed to save blocked dates:', error);
    return NextResponse.json({ error: "Couldn't save those dates. Try again." }, { status: 500 });
}
