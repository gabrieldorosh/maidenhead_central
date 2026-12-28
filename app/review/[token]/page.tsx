import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';

import Container from '@/app/components/Container';
import prisma from '@/app/libs/prismadb';
import { requestIdFromReviewToken } from '@/app/libs/reviewLink';
import { firstName, stayMonth } from '@/app/libs/reviews';
import { reviewableStay } from '@/app/libs/reviews.server';
import ReviewForm from './ReviewForm';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
    title: 'Review your stay',
    robots: { index: false, follow: false },
    referrer: 'no-referrer',
};

// Where a guest writes their review, from the link in their thank-you email
const ReviewPage = async ({ params }: { params: Promise<{ token: string }> }) => {
    const { token } = await params;
    const requestId = requestIdFromReviewToken(token);
    const stay = requestId ? await reviewableStay(requestId) : null;
    if (!stay) notFound();
    const done = await prisma.review.findUnique({ where: { id: stay.id }, select: { id: true } });

    return (
        <Container>
            <div className="mx-auto max-w-md py-8 md:py-14">
                <h1 className="text-xl font-extrabold text-ink">{done ? "You've reviewed this stay" : 'How was your stay?'}</h1>
                <div className="mt-5 flex items-center gap-4">
                    <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-band">
                        <Image src={stay.listing.imageSrc} alt="" fill priority sizes="80px" className="object-cover" />
                    </div>
                    <div className="min-w-0 text-sm text-slate-600">
                        <p className="text-base font-bold text-ink">{stay.listing.title}</p>
                        <p>{stayMonth(stay.startDate)}</p>
                    </div>
                </div>
                {done
                    ? <p className="mt-6 text-slate-600">Thank you. To change or remove it, reply to the email we sent you.</p>
                    : <ReviewForm token={token} defaultName={firstName(stay.guestName)} />}
            </div>
        </Container>
    );
};

export default ReviewPage;
