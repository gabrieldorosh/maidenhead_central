import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { requireAdmin } from '@/app/libs/admin';
import { feedReservationWhere } from '@/app/libs/calendarSync';

const isObjectId = (value?: string) => !!value && /^[a-f0-9]{24}$/i.test(value);

/** Admins disconnect an extra calendar. Its imported reservations go with it. */
export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ listingId?: string; feedId?: string }> }
) {
    const { response } = await requireAdmin();
    if (response) return response;

    const { listingId, feedId } = await params;
    if (!isObjectId(listingId) || !isObjectId(feedId)) {
        return NextResponse.json({ error: 'Calendar not found' }, { status: 404 });
    }

    const feed = await prisma.listingCalendarFeed.findFirst({ where: { id: feedId, listingId }, select: { id: true } });
    if (!feed) return NextResponse.json({ error: 'Calendar not found' }, { status: 404 });

    const [removed] = await prisma.$transaction([
        prisma.reservation.deleteMany({ where: feedReservationWhere(listingId!, feed.id) }),
        prisma.listingCalendarFeed.delete({ where: { id: feed.id } }),
    ]);

    return NextResponse.json({ deleted: true, reservationsRemoved: removed.count });
}
