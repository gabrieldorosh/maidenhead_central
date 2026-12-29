import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { requireAdmin } from '@/app/libs/admin';
import { MAX_CLEANER_PAY, readCleanerPay } from '@/app/libs/cleanerPay';
import { turnoverKey } from '@/app/libs/cleaningSchedule';

const OBJECT_ID = /^[a-f0-9]{24}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Admin allocates a clean to a cleaner (or nobody), leaves notes for them and sets its pay. */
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

    const key = turnoverKey({ listingId, checkOut: date, kind });
    const existing = await prisma.cleanAssignment.findUnique({ where: { key }, select: { cleanerId: true, pay: true } });

    const cleanerId = body?.cleanerId || null;
    let usualPay: number | null = null;
    if (cleanerId !== null) {
        if (typeof cleanerId !== 'string' || !OBJECT_ID.test(cleanerId)) {
            return NextResponse.json({ error: 'Unknown cleaner' }, { status: 400 });
        }
        const cleaner = await prisma.user.findUnique({ where: { id: cleanerId }, select: { role: true, cleanerPay: true } });
        // Someone who has left the team keeps the cleans they already had
        const allowed = cleaner?.role === 'cleaner' || (cleaner && existing?.cleanerId === cleanerId);
        if (allowed) usualPay = cleaner.cleanerPay;
        else return NextResponse.json({ error: 'Unknown cleaner' }, { status: 400 });
    }

    if (body?.note !== undefined && body.note !== null && typeof body.note !== 'string') {
        return NextResponse.json({ error: 'Notes must be text' }, { status: 400 });
    }
    const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 1000) || null : null;

    // Pay for this clean only. Left out: unchanged, unless someone else now has the clean.
    const typedPay = body?.pay === undefined ? undefined : readCleanerPay(body.pay);
    if (body?.pay !== undefined && typedPay === undefined) {
        return NextResponse.json({ error: `Enter the pay in pounds, up to £${MAX_CLEANER_PAY.toLocaleString('en-GB')}` }, { status: 400 });
    }
    let pay = typedPay !== undefined ? typedPay : existing && existing.cleanerId === cleanerId ? existing.pay : null;
    // The usual amount isn't saved on the clean, so it follows the cleaner's rate
    if (cleanerId === null || pay === usualPay) pay = null;

    const assignment = await prisma.cleanAssignment.upsert({
        where: { key },
        create: { key, listingId, date, cleanerId, note, pay },
        update: { cleanerId, note, pay },
        select: { key: true, cleanerId: true, note: true, pay: true },
    });
    return NextResponse.json(assignment);
}
