import bcrypt from 'bcrypt';
import prisma from '../../libs/prismadb';
import { NextResponse } from 'next/server';
import { sendVerificationEmail } from '../../libs/emailVerification';
import { passwordProblem } from '../../libs/passwordRules';
import { allowFromPlace, REQUEST_LIMITS } from '../../libs/loginLimit';

export async function POST(
    request: Request
) {
    const body = await request.json().catch(() => ({}));
    const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 100) : '';
    // Emails are stored lower-case so "Host@…" can't sit beside "host@…".
    // Admin and team access is matched by email, so a look-alike account
    // would otherwise get the real person's access.
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json({ error: 'Enter your name and a valid email address' }, { status: 400 });
    }
    const problem = passwordProblem(password, email);
    if (problem) {
        return NextResponse.json({ error: problem }, { status: 400 });
    }

    if (!(await allowFromPlace('sign-up', request.headers, REQUEST_LIMITS.signUp))) {
        return NextResponse.json({ error: 'Too many attempts. Please try again in an hour.' }, { status: 429 });
    }

    const existing = await prisma.user.findFirst({
        where: { email: { equals: email, mode: 'insensitive' } },
        select: { id: true },
    });
    if (existing) {
        return NextResponse.json({ error: 'An account with that email already exists' }, { status: 409 });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
        data: {
            name,
            email,
            hashedPassword,
        },
        // Never return the password hash
        select: { id: true, name: true, email: true }
    });

    // They can't sign in until they click the link. If the email fails,
    // trying to sign in sends another.
    const result = await sendVerificationEmail({ id: user.id, email, name });

    return NextResponse.json({ ...user, verificationSent: result.sent }, { status: 201 });
}
