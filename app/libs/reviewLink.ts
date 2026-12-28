import { createHmac, timingSafeEqual } from 'crypto';

import { siteUrl } from './siteUrl';

// The private link a guest writes their review through, sent in the thank-you
// email. Like payment links, it's the booking's id plus a signature only the
// site can make, so only someone who booked and stayed can leave a review.

function signature(requestId: string): string {
    const secret = process.env.NEXTAUTH_SECRET;
    if (!secret) throw new Error('NEXTAUTH_SECRET is not set');
    return createHmac('sha256', secret).update(`review-link:${requestId}`).digest('hex').slice(0, 32);
}

export const reviewToken = (requestId: string): string => `${requestId}-${signature(requestId)}`;

export const reviewUrl = (requestId: string): string => `${siteUrl()}/review/${reviewToken(requestId)}`;

/** The booking a review link is for, or null if the link isn't genuine. */
export function requestIdFromReviewToken(token: unknown): string | null {
    const match = typeof token === 'string' ? token.match(/^([a-f0-9]{24})-([a-f0-9]{32})$/) : null;
    if (!match) return null;
    return timingSafeEqual(Buffer.from(match[2]), Buffer.from(signature(match[1]))) ? match[1] : null;
}
