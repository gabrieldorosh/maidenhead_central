import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';

import getCurrentUser from '@/app/actions/getCurrentUser';
import { isObjectId } from './objectId';

// Admins are users with role "admin" (#61), plus anyone whose email is in
// the ADMIN_EMAILS env var (comma-separated), so there is always a way in.
export function isAdminEmail(email?: string | null): boolean {
    if (!email) return false;

    const admins = (process.env.ADMIN_EMAILS || '')
        .split(',')
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean);

    return admins.includes(email.trim().toLowerCase());
}

type RoleUser = { role?: string | null; email?: string | null; emailVerified?: Date | string | null };

// Admin and cleaner access need a verified email, so signing up with
// someone else's address (e.g. one in ADMIN_EMAILS) gets you nothing.
export function isAdminUser(user: RoleUser): boolean {
    if (!user.emailVerified) return false;
    return user.role === 'admin' || isAdminEmail(user.email);
}

export function isCleanerUser(user: RoleUser): boolean {
    if (!user.emailVerified) return false;
    return user.role === 'cleaner';
}

type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

// For API routes: returns the signed-in admin, or a 401/403 response.
export async function requireAdmin(): Promise<
    { user: CurrentUser; response?: undefined } | { user?: undefined; response: NextResponse }
> {
    const user = await getCurrentUser();

    if (!user) {
        return { response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
    }

    if (!user.isAdmin) {
        return { response: NextResponse.json({ error: 'Admins only' }, { status: 403 }) };
    }

    return { user };
}

/**
 * For admin-only API routes about one thing, e.g. /api/listings/[listingId]:
 * the ids from the web address, or a 401, 403 or 404 response.
 */
export async function requireAdminFor<Ids extends Record<string, string>>(
    params: Promise<Ids>
): Promise<{ ids: Ids; response?: undefined } | { ids?: undefined; response: NextResponse }> {
    const { response } = await requireAdmin();
    if (response) return { response };
    const ids = await params;
    if (!Object.values(ids).every(isObjectId)) {
        return { response: NextResponse.json({ error: 'Not found' }, { status: 404 }) };
    }
    return { ids };
}

/**
 * Prisma filter for the listings a user may manage: admins manage every
 * listing (#27), anyone else only listings they own.
 */
export function manageableListingWhere(user: { id: string; isAdmin?: boolean }): Prisma.ListingWhereInput {
    return user.isAdmin ? {} : { userId: user.id };
}
