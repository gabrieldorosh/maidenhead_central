import { NextResponse } from 'next/server';

import { verifyEmailToken } from '@/app/libs/emailVerification';

// The link in the verification email lands here, then shows the result page
export async function GET(request: Request) {
    const url = new URL(request.url);
    const status = await verifyEmailToken(url.searchParams.get('token'));
    return NextResponse.redirect(new URL(`/verify-email?status=${status}`, url.origin), 303);
}
