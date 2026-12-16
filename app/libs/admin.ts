import { NextResponse } from 'next/server';

import getCurrentUser from '@/app/actions/getCurrentUser';

// Admins are configured by email in the ADMIN_EMAILS env var
// (comma-separated). If it isn't set, nobody is an admin.
// To be replaced by a role on the user model (#61).
export function isAdminEmail(email?: string | null): boolean {
    if (!email) return false;

    const admins = (process.env.ADMIN_EMAILS || '')
        .split(',')
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean);

    return admins.includes(email.trim().toLowerCase());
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
