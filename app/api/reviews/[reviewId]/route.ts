import { NextResponse } from 'next/server';

import { requireAdmin } from '@/app/libs/admin';
import prisma from '@/app/libs/prismadb';
import { isHideReason } from '@/app/libs/reviews';

/** Admins take a review down, with a reason, or put it back. Body: { hiddenReason } */
export async function PATCH(request: Request, { params }: { params: Promise<{ reviewId: string }> }) {
    const { response } = await requireAdmin();
    if (response) return response;

    const { reviewId } = await params;
    const { hiddenReason } = (await request.json().catch(() => null)) ?? {};
    if (hiddenReason !== null && !isHideReason(hiddenReason)) {
        return NextResponse.json({ error: 'Choose a reason' }, { status: 400 });
    }
    const { count } = /^[a-f0-9]{24}$/i.test(reviewId)
        ? await prisma.review.updateMany({ where: { id: reviewId }, data: { hiddenReason } })
        : { count: 0 };
    if (!count) return NextResponse.json({ error: 'Review not found' }, { status: 404 });
    return NextResponse.json({ hiddenReason });
}
