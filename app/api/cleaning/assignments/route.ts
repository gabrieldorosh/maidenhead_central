import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { requireAdmin } from '@/app/libs/admin';
import { turnoverKey } from '@/app/libs/cleaningSchedule';

const OBJECT_ID = /^[a-f0-9]{24}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Admin allocates a clean to a cleaner (or nobody) and leaves notes for them. */
export async function PUT(request: Request) {
    const { response } = await requireAdmin();
    if (response) return response;

    const body = await request.json().catch(() => null);
    const listingId = body?.listingId;
    const date = body?.date;
    const kind = body?.kind === 'refresh' ? 'refresh' : undefined;
    if (typeof listingId !== 'string' || !OBJECT_ID.test(listingId) || typeof date !== 'string' || !DAY.test(date)) {
        return NextResponse.json({ error: 'Unknown clean' }, { status: 400 });
    }

    const cleanerId = body?.cleanerId || null;
    if (cleanerId !== null) {
        if (typeof cleanerId !== 'string' || !OBJECT_ID.test(cleanerId)) {
            return NextResponse.json({ error: 'Unknown cleaner' }, { status: 400 });
        }
        const cleaner = await prisma.user.findFirst({ where: { id: cleanerId, role: 'cleaner' }, select: { id: true } });
        if (!cleaner) return NextResponse.json({ error: 'Unknown cleaner' }, { status: 400 });
    }

    if (body?.note !== undefined && body.note !== null && typeof body.note !== 'string') {
        return NextResponse.json({ error: 'Notes must be text' }, { status: 400 });
    }
    const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 1000) || null : null;

    const key = turnoverKey({ listingId, checkOut: date, kind });
    const assignment = await prisma.cleanAssignment.upsert({
        where: { key },
        create: { key, listingId, date, cleanerId, note },
        update: { cleanerId, note },
        select: { key: true, cleanerId: true, note: true },
    });
    return NextResponse.json(assignment);
}
