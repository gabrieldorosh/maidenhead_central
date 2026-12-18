import { NextResponse } from 'next/server';
import { Resend } from 'resend';

import prisma from '@/app/libs/prismadb';
import { requireAdmin } from '@/app/libs/admin';
import { getTurnovers, withAssignments } from '@/app/libs/cleaningSchedule.server';
import { createCleanerAllocationEmail } from '@/app/libs/cleanerEmails';

const resend = new Resend(process.env.RESEND_API_KEY);
const OBJECT_ID = /^[a-f0-9]{24}$/i;
const MAX_DAYS = 120;
const siteUrl = () => (process.env.NEXTAUTH_URL || 'https://maidenhead-central.vercel.app').replace(/\/$/, '');

/**
 * Admin emails a cleaner their allocated cleans: one clean (`key`), or every
 * clean in the next `days` days.
 */
export async function POST(request: Request) {
    const { response } = await requireAdmin();
    if (response) return response;

    const body = await request.json().catch(() => null);
    const cleanerId = body?.cleanerId;
    if (typeof cleanerId !== 'string' || !OBJECT_ID.test(cleanerId)) {
        return NextResponse.json({ error: 'Choose a cleaner' }, { status: 400 });
    }
    const key = typeof body?.key === 'string' ? body.key : null;
    const days = Number(body?.days);
    if (!key && (!Number.isInteger(days) || days < 1 || days > MAX_DAYS)) {
        return NextResponse.json({ error: `Choose a period of 1 to ${MAX_DAYS} days` }, { status: 400 });
    }

    const cleaner = await prisma.user.findFirst({
        where: { id: cleanerId, role: 'cleaner' },
        select: { id: true, name: true, email: true },
    });
    if (!cleaner?.email) return NextResponse.json({ error: 'Unknown cleaner, or they have no email address' }, { status: 400 });

    const all = await withAssignments(await getTurnovers(null, key ? MAX_DAYS * 3 : days));
    const cleans = key
        ? all.filter((t) => t.key === key && t.cleanerId === cleaner.id)
        : all.filter((t) => t.cleanerId === cleaner.id);
    if (key && cleans.length === 0) {
        return NextResponse.json({ error: 'Allocate this clean to the cleaner first' }, { status: 400 });
    }

    const listings = await prisma.listing.findMany({ select: { id: true, title: true } });
    const period = key ? 'this clean' : days === 1 ? 'today' : `the next ${days} days`;
    const { error } = await resend.emails.send({
        from: `${process.env.EMAIL_FROM_NAME} <${process.env.EMAIL_FROM_ADDRESS}>`,
        to: [cleaner.email],
        subject: key ? 'Your next clean' : `Your cleans for ${period}`,
        html: createCleanerAllocationEmail({
            name: cleaner.name,
            titles: Object.fromEntries(listings.map((l) => [l.id, l.title])),
            scheduleUrl: `${siteUrl()}/cleaning`,
            period,
            cleans,
        }),
    });
    if (error) {
        console.error('Cleaner allocation email failed:', error);
        return NextResponse.json({ error: "Couldn't send the email. Try again." }, { status: 502 });
    }
    return NextResponse.json({ sent: cleans.length });
}
