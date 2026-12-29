import { NextResponse } from 'next/server';

import { HOMES, planHome } from '@/app/fill-details/plan';
import { requireAdmin } from '@/app/libs/admin';
import { refreshScheduledCheckInEmails } from '@/app/libs/checkInEmail';
import prisma from '@/app/libs/prismadb';

// Saves what the one-off Fill in details page lists. Works it out again from what's
// saved now, so tapping twice, or after a change on Manage, overwrites nothing.
export async function POST() {
    const { response } = await requireAdmin();
    if (response) return response;

    for (const { id, details } of HOMES) {
        const current = await prisma.listing.findUnique({ where: { id }, include: { guestInfo: true } });
        if (!current) continue;
        const { listing, info } = planHome(current, details);
        if (Object.keys(listing).length > 0) await prisma.listing.update({ where: { id }, data: listing });
        if (Object.keys(info).length > 0) {
            await prisma.listingGuestInfo.upsert({ where: { listingId: id }, create: { listingId: id, ...info }, update: info });
            // Emails already queued for today have the old house rules in them
            await refreshScheduledCheckInEmails(id);
        }
    }
    return NextResponse.json({ ok: true });
}
