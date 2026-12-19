import { NextResponse } from 'next/server';

import { requestPasswordReset } from '@/app/libs/passwordReset';

// Always the same answer, so this can't be used to find out who has an account
export async function POST(request: Request) {
    const body = await request.json().catch(() => ({}));
    const email = typeof body?.email === 'string' ? body.email : '';
    if (!email.trim()) {
        return NextResponse.json({ error: 'Enter your email address' }, { status: 400 });
    }
    const result = await requestPasswordReset(email);
    // No address in the log, just the outcome, so "I never got the email" can be checked in Vercel
    console.info('Password reset request:', result);
    if (result === 'email-failed') {
        return NextResponse.json({ error: "We couldn't send the email just now. Please try again in a few minutes." }, { status: 502 });
    }
    return NextResponse.json({ ok: true });
}
