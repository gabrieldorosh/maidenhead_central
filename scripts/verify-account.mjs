#!/usr/bin/env node
// Marks one account's email as verified, for when the confirmation email
// can't reach you (e.g. while email sending is being fixed). Only someone
// with the database password can run it, so it doesn't weaken sign-up.
//
//   npm run verify-account -- you@example.com            dry run: shows the account
//   npm run verify-account -- you@example.com --apply    marks it verified
//
// Only use it for addresses you know belong to the person (e.g. your own).

import { PrismaClient } from '@prisma/client';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const email = args.find((a) => !a.startsWith('--'))?.trim().toLowerCase();

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Usage: npm run verify-account -- you@example.com [--apply]');
    process.exit(2);
}

function describeTarget(url) {
    if (!url) return '(from .env)';
    try {
        const u = new URL(url);
        return `${u.protocol}//${u.host}${u.pathname}`;
    } catch {
        return '(unparseable DATABASE_URL)';
    }
}

const prisma = new PrismaClient();

try {
    console.log(`Database: ${describeTarget(process.env.DATABASE_URL)}`);
    const matches = await prisma.user.findMany({
        where: { email: { equals: email, mode: 'insensitive' } },
        select: { id: true, email: true, name: true, emailVerified: true, hashedPassword: true, role: true },
        take: 2,
    });

    if (matches.length === 0) {
        console.error(`No account uses ${email}.`);
        process.exitCode = 1;
    } else if (matches.length > 1) {
        console.error(`More than one account uses ${email} with different capital letters. Run npm run launch-prep to see them and remove the extra one first.`);
        process.exitCode = 1;
    } else {
        const user = matches[0];
        const login = user.hashedPassword ? 'password' : 'Google/GitHub';
        console.log(`Account: ${user.id} "${user.email}" ${user.name || ''} (${login}${user.role ? `, role ${user.role}` : ''})`);
        if (user.emailVerified) {
            console.log(`Already verified on ${user.emailVerified.toISOString()}. Nothing to do.`);
        } else if (!apply) {
            console.log('Not verified. Re-run with --apply to mark it verified.');
        } else {
            await prisma.user.update({ where: { id: user.id }, data: { emailVerified: new Date() } });
            await prisma.emailVerificationToken.deleteMany({ where: { userId: user.id } });
            console.log('Marked as verified. You can sign in now.');
        }
    }
} catch (error) {
    console.error(error);
    process.exitCode = 1;
} finally {
    await prisma.$disconnect();
}
