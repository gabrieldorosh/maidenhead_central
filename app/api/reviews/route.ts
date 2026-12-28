import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';

import { escapeHtml } from '@/app/libs/bookingRules';
import { listingPath } from '@/app/libs/listingAddress';
import { notifyHosts } from '@/app/libs/notifyHosts';
import prisma from '@/app/libs/prismadb';
import { requestIdFromReviewToken } from '@/app/libs/reviewLink';
import { validateReview } from '@/app/libs/reviews';
import { reviewableStay } from '@/app/libs/reviews.server';
import { siteUrl } from '@/app/libs/siteUrl';

// A guest's review, from the link in their thank-you email. Shown straight away.
export async function POST(request: Request) {
    const body = await request.json().catch(() => ({}));
    const requestId = requestIdFromReviewToken(body?.token);
    const stay = requestId ? await reviewableStay(requestId) : null;
    if (!stay) return NextResponse.json({ error: "This review link doesn't work. Use the one in your email." }, { status: 404 });

    const checked = validateReview(body);
    if (!checked.ok) return NextResponse.json({ error: checked.error }, { status: 400 });

    try {
        await prisma.review.create({ data: { id: stay.id, listingId: stay.listing.id, stayedAt: stay.startDate, ...checked.value } });
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            return NextResponse.json({ error: "You've already reviewed this stay. Thank you." }, { status: 409 });
        }
        throw error;
    }

    const { name, rating, text } = checked.value;
    await notifyHosts(
        `New ${rating}-star review - ${stay.listing.title}`,
        `<p><strong>${escapeHtml(name)}</strong> gave ${escapeHtml(stay.listing.title)} ${rating} out of 5.</p>
        <div style="white-space: pre-line; padding: 16px; background: #f3f7fd; border-radius: 12px;">${escapeHtml(text)}</div>
        <p>It's on <a href="${siteUrl()}${listingPath(stay.listing)}#reviews">the home's page</a> now.</p>`
    );
    return NextResponse.json({ ok: true }, { status: 201 });
}
