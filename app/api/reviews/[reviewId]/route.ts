import { NextResponse } from 'next/server';

import { requireAdminFor } from '@/app/libs/admin';
import prisma from '@/app/libs/prismadb';
import { isHideReason } from '@/app/libs/reviews';

/** Admins take a review down, with a reason, or put it back. Body: { hiddenReason } */
export async function PATCH(request: Request, { params }: { params: Promise<{ reviewId: string }> }) {
    const { ids, response } = await requireAdminFor(params);
    if (response) return response;

    const { hiddenReason } = (await request.json().catch(() => null)) ?? {};
    if (hiddenReason !== null && !isHideReason(hiddenReason)) {
        return NextResponse.json({ error: 'Choose a reason' }, { status: 400 });
    }
    const { count } = await prisma.review.updateMany({ where: { id: ids.reviewId }, data: { hiddenReason } });
    if (!count) return NextResponse.json({ error: 'Review not found' }, { status: 404 });
    return NextResponse.json({ hiddenReason });
}
