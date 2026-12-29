import { NextResponse } from 'next/server';

import getCurrentUser from '@/app/actions/getCurrentUser';
import { isObjectId } from './objectId';
import prisma from './prismadb';
import { manageableListingWhere } from './admin';

type HostRequest = NonNullable<Awaited<ReturnType<typeof findRequest>>>;

function findRequest(requestId: string, user: { id: string; isAdmin?: boolean }) {
    return prisma.bookingRequest.findFirst({
        where: { id: requestId, listing: manageableListingWhere(user) },
    });
}

/**
 * For booking request API routes: the signed-in host's request, or an error
 * response. Admins can manage any listing's requests; other hosts only their own.
 */
export async function requireHostRequest(
    requestId: string | undefined
): Promise<{ request: HostRequest; response?: undefined } | { request?: undefined; response: NextResponse }> {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
        return { response: NextResponse.json({ error: 'Unauthorised' }, { status: 401 }) };
    }
    if (!isObjectId(requestId)) {
        return { response: NextResponse.json({ error: 'Request not found' }, { status: 404 }) };
    }
    const request = await findRequest(requestId, currentUser);
    if (!request) {
        return { response: NextResponse.json({ error: 'Request not found' }, { status: 404 }) };
    }
    return { request };
}
