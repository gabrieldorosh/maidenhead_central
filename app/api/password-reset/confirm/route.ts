import { NextResponse } from 'next/server';

import { resetPassword } from '@/app/libs/passwordReset';
import { passwordProblem } from '@/app/libs/passwordRules';

const ERRORS = {
    expired: 'This link has expired. Ask for a new one.',
    invalid: "This link doesn't work. It may have been used already. Ask for a new one.",
    'weak-password': 'Choose a different password',
} as const;

export async function POST(request: Request) {
    const body = await request.json().catch(() => ({}));
    const result = await resetPassword(body?.token, body?.password);
    if (result === 'reset') return NextResponse.json({ ok: true });
    const problem = result === 'weak-password' ? passwordProblem(String(body?.password ?? '')) : null;
    return NextResponse.json({ error: problem ?? ERRORS[result], reason: result }, { status: 400 });
}
