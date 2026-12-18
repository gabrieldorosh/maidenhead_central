import { NextResponse } from 'next/server';

import { MIN_PASSWORD_LENGTH, resetPassword } from '@/app/libs/passwordReset';

const ERRORS = {
    expired: 'This link has expired. Ask for a new one.',
    invalid: "This link doesn't work. It may have been used already. Ask for a new one.",
    'weak-password': `Use a password of at least ${MIN_PASSWORD_LENGTH} characters`,
} as const;

export async function POST(request: Request) {
    const body = await request.json().catch(() => ({}));
    const result = await resetPassword(body?.token, body?.password);
    if (result === 'reset') return NextResponse.json({ ok: true });
    return NextResponse.json({ error: ERRORS[result], reason: result }, { status: 400 });
}
