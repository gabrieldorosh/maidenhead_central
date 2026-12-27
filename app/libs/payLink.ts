import { createHmac, timingSafeEqual } from 'crypto';

import { siteUrl } from './siteUrl';

// The private link a guest pays through. Guests have no account, so the link
// itself is the key: the booking's id plus a signature only the site can make.

function signature(requestId: string): string {
    const secret = process.env.NEXTAUTH_SECRET;
    if (!secret) throw new Error('NEXTAUTH_SECRET is not set');
    return createHmac('sha256', secret).update(`pay-link:${requestId}`).digest('hex').slice(0, 32);
}

export const payToken = (requestId: string): string => `${requestId}-${signature(requestId)}`;

export const payUrl = (requestId: string): string => `${siteUrl()}/pay/${payToken(requestId)}`;

/** The booking request a payment link is for, or null if the link isn't genuine. */
export function requestIdFromPayToken(token: string | undefined): string | null {
    const match = token?.match(/^([a-f0-9]{24})-([a-f0-9]{32})$/);
    if (!match) return null;
    return timingSafeEqual(Buffer.from(match[2]), Buffer.from(signature(match[1]))) ? match[1] : null;
}
