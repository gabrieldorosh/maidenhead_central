import { NextResponse } from 'next/server';

import { withinTime } from '@/app/libs/withinTime';
import prisma from '@/app/libs/prismadb';

export const dynamic = 'force-dynamic';

/**
 * For the service that watches whether the site is up: 200 when the site and
 * its database answer, else 503. /api/health also covers the timed jobs; a
 * late calendar check there doesn't mean the site is down.
 */
export async function GET() {
    const up = await withinTime(prisma.$runCommandRaw({ ping: 1 }), 8000).then(() => true, () => false);
    return NextResponse.json({ up }, { status: up ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}
