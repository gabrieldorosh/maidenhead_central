import { NextResponse } from 'next/server';

import getCurrentUser from '@/app/actions/getCurrentUser';
import prisma from './prismadb';

type HostRequest = NonNullable<Awaited<ReturnType<typeof findRequest>>>;

function findRequest(requestId: string, hostId: string) {
    return prisma.bookingRequest.findFirst({
        where: { id: requestId, listing: { userId: hostId } },
    });
}

/**
 * For booking request API routes: the signed-in host's request, or an error
 * response. Only the host of the listing can manage its requests.
 */
export async function requireHostRequest(
    requestId: string | undefined
): Promise<{ request: HostRequest; response?: undefined } | { request?: undefined; response: NextResponse }> {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
        return { response: NextResponse.json({ error: 'Unauthorised' }, { status: 401 }) };
    }
    if (!requestId || !/^[a-f0-9]{24}$/i.test(requestId)) {
        return { response: NextResponse.json({ error: 'Request not found' }, { status: 404 }) };
    }
    const request = await findRequest(requestId, currentUser.id);
    if (!request) {
        return { response: NextResponse.json({ error: 'Request not found' }, { status: 404 }) };
    }
    return { request };
}
