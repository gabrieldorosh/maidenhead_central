import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { isAdminEmail, requireAdmin } from '@/app/libs/admin';
import { MAX_CLEANER_PAY, readCleanerPay } from '@/app/libs/cleanerPay';
import { ukDateKey } from '@/app/libs/cleaningSchedule';
import { noticeNewHost } from '@/app/libs/hostSecurity';
import { isRole } from '@/app/libs/roles';

export const dynamic = 'force-dynamic';

const teamSelect = { id: true, name: true, email: true, role: true, cleanerListingIds: true, cleanerPay: true } as const;

/** Admins and cleaners, and the properties cleaners can be assigned to. */
export async function GET() {
    const { response } = await requireAdmin();
    if (response) return response;

    const [members, listings] = await Promise.all([
        prisma.user.findMany({
            where: { role: { in: ['admin', 'cleaner'] } },
            select: teamSelect,
            orderBy: { name: 'asc' },
        }),
        prisma.listing.findMany({ select: { id: true, title: true }, orderBy: { title: 'asc' } }),
    ]);

    return NextResponse.json({ members, listings });
}

/**
 * Set a user's role by email. They must have signed up first.
 * Body: { email, role: "admin" | "cleaner" | null, listingIds?: string[], pay?: usual pay for a clean }
 */
export async function PUT(request: Request) {
    const { user: currentUser, response } = await requireAdmin();
    if (response) return response;

    const body = await request.json().catch(() => ({}));
    const email = typeof body?.email === 'string' ? body.email.trim() : '';
    const role = body?.role ?? null;

    if (!email) {
        return NextResponse.json({ error: 'Enter their email address' }, { status: 400 });
    }
    if (role !== null && !isRole(role)) {
        return NextResponse.json({ error: 'Role must be admin, cleaner or none' }, { status: 400 });
    }

    const listingIds: string[] = Array.isArray(body?.listingIds)
        ? body.listingIds.filter((id: unknown): id is string => typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id))
        : [];

    // Left out: their usual pay stays as it is
    const pay = role === 'cleaner' && body?.pay !== undefined ? readCleanerPay(body.pay) : undefined;
    if (role === 'cleaner' && body?.pay !== undefined && pay === undefined) {
        return NextResponse.json({ error: `Enter the pay in pounds, up to £${MAX_CLEANER_PAY.toLocaleString('en-GB')}`, field: 'pay' }, { status: 400 });
    }

    const matches = await prisma.user.findMany({
        where: { email: { equals: email, mode: 'insensitive' } },
        select: { id: true, email: true, emailVerified: true, role: true, cleanerPay: true },
        take: 2,
    });
    // Older sign-ups could differ only by capital letters; don't guess which is real
    if (matches.length > 1) {
        return NextResponse.json({
            error: 'More than one account uses that email with different capital letters. Remove the extra account first.'
        }, { status: 409 });
    }
    const target = matches[0];
    if (!target) {
        return NextResponse.json({
            error: 'No account with that email. Ask them to sign up on the website first, then add them here.'
        }, { status: 404 });
    }

    // Roles only work once the email is verified (see admin.ts)
    if (role !== null && !target.emailVerified) {
        return NextResponse.json({
            error: "That account hasn't confirmed its email yet. Ask them to sign in and click the link we email them, then try again."
        }, { status: 409 });
    }

    // Don't let an admin remove their own access by accident
    if (target.id === currentUser.id && role !== 'admin' && !isAdminEmail(currentUser.email)) {
        return NextResponse.json({ error: "You can't remove your own admin access" }, { status: 409 });
    }

    let cleanerListingIds: string[] = [];
    if (role === 'cleaner' && listingIds.length > 0) {
        const existing = await prisma.listing.findMany({
            where: { id: { in: listingIds } },
            select: { id: true },
        });
        cleanerListingIds = existing.map((l) => l.id);
    }

    // A new rate is for cleans from today on: write the old one on the cleans
    // already done, so what they were paid doesn't change
    const oldPay = target.cleanerPay;
    const keepOldPay = pay !== undefined && typeof oldPay === 'number' && oldPay !== pay
        ? [prisma.cleanAssignment.updateMany({
            where: { cleanerId: target.id, date: { lt: ukDateKey(new Date()) }, OR: [{ pay: null }, { pay: { isSet: false } }] },
            data: { pay: oldPay },
        })]
        : [];
    const results = await prisma.$transaction([
        ...keepOldPay,
        prisma.user.update({
            where: { id: target.id },
            data: { role, cleanerListingIds, ...(pay !== undefined ? { cleanerPay: pay } : {}) },
            select: teamSelect,
        }),
    ]);
    const updated = results[results.length - 1] as Prisma.UserGetPayload<{ select: typeof teamSelect }>;

    if (role === 'admin' && target.role !== 'admin') await noticeNewHost(updated, currentUser);

    return NextResponse.json(updated);
}
