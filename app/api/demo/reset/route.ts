import { NextResponse } from 'next/server';

import getCurrentUser from '@/app/actions/getCurrentUser';
import { isAuthorizedCronRequest } from '@/app/libs/cronAuth';
import { isDemoMode } from '@/app/libs/demo';
import { DemoResetRefused, isDemoDatabaseEmpty, resetDemoData } from '@/app/libs/demoSeed';
import prisma from '@/app/libs/prismadb';

export const dynamic = 'force-dynamic';

async function reset() {
    try {
        const result = await resetDemoData(prisma);
        return NextResponse.json({ success: true, ...result });
    } catch (error) {
        if (error instanceof DemoResetRefused) {
            return NextResponse.json({ error: error.message }, { status: 409 });
        }
        console.error('Demo reset failed:', error);
        return NextResponse.json({ error: 'Demo reset failed' }, { status: 500 });
    }
}

// Nightly reset by Vercel Cron (demo site only)
export async function GET(request: Request) {
    if (!isDemoMode()) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (!isAuthorizedCronRequest(request)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return reset();
}

// "Reset demo" button: admins, or anyone while the demo has no data yet
export async function POST() {
    if (!isDemoMode()) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const user = await getCurrentUser();
    if (!user?.isAdmin && !(await isDemoDatabaseEmpty(prisma))) {
        return NextResponse.json({ error: 'Sign in as the demo host to reset the demo' }, { status: 403 });
    }
    return reset();
}
