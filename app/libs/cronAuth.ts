import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (value: string) => createHash('sha256').update(value).digest();

/**
 * Checks a request against the cron secret.
 *
 * Vercel Cron sends `Authorization: Bearer <CRON_SECRET>` when the
 * CRON_SECRET env var is set, so that is the primary name. CRON_SECRET_TOKEN
 * is still accepted for older deployments. A `?token=` query parameter is
 * supported for external cron services.
 */
export function getCronSecret(): string | undefined {
    return process.env.CRON_SECRET || process.env.CRON_SECRET_TOKEN || undefined;
}

export function isAuthorizedCronRequest(request: Request): boolean {
    const secret = getCronSecret();
    if (!secret) {
        return false;
    }

    const authHeader = request.headers.get('authorization');
    const headerToken = authHeader?.startsWith('Bearer ')
        ? authHeader.slice('Bearer '.length)
        : null;
    const queryToken = new URL(request.url).searchParams.get('token');

    // Compared in constant time, so the answer's speed gives nothing away
    return timingSafeEqual(digest(headerToken || queryToken || ''), digest(secret));
}
