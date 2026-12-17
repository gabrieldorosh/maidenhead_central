#!/usr/bin/env node
// Sends one test email through Resend and prints exactly what Resend says,
// to find out why the site's emails aren't arriving.
//
//   npm run email-test -- you@example.com
//
// Uses RESEND_API_KEY, EMAIL_FROM_ADDRESS and EMAIL_FROM_NAME from the shell
// or .env, so set them to the same values as in Vercel. Sends nothing else.

import { readFileSync } from 'node:fs';
import { Resend } from 'resend';

// Read .env like Prisma does, without overriding the shell
try {
    for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
        const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
        if (match && process.env[match[1]] === undefined) {
            process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
        }
    }
} catch {
    // No .env: use the shell only
}

const to = process.argv[2];
const { RESEND_API_KEY, EMAIL_FROM_ADDRESS, EMAIL_FROM_NAME } = process.env;

const missing = [
    !to && 'the address to send to (npm run email-test -- you@example.com)',
    !RESEND_API_KEY && 'RESEND_API_KEY',
    !EMAIL_FROM_ADDRESS && 'EMAIL_FROM_ADDRESS',
].filter(Boolean);
if (missing.length) {
    console.error(`Missing: ${missing.join(', ')}`);
    process.exit(2);
}

const from = `${EMAIL_FROM_NAME || 'Maidenhead Central'} <${EMAIL_FROM_ADDRESS}>`;
console.log(`From: ${from}`);
console.log(`To:   ${to}`);
console.log(`Key:  ${RESEND_API_KEY.slice(0, 6)}… (${RESEND_API_KEY.length} characters)\n`);

const { data, error } = await new Resend(RESEND_API_KEY).emails.send({
    from,
    to: [to],
    subject: 'Maidenhead Central test email',
    html: '<p>This is a test from <code>npm run email-test</code>. If you can read it, sending works.</p>',
});

if (error) {
    console.error('Resend refused the email:');
    console.error(JSON.stringify(error, null, 2));
    const message = String(error.message || '');
    if (/domain is not verified|verify a domain/i.test(message)) {
        console.error(`\nFix: in Resend > Domains, add and verify the domain of ${EMAIL_FROM_ADDRESS} (it needs DNS records), or change EMAIL_FROM_ADDRESS to an address on a verified domain.`);
    } else if (/only send testing emails/i.test(message)) {
        console.error('\nFix: Resend is in test mode. Verify your own domain in Resend > Domains and send from an address on it (not onboarding@resend.dev).');
    } else if (/api key/i.test(message)) {
        console.error('\nFix: RESEND_API_KEY is wrong or revoked. Create a new key in Resend > API Keys and put it in Vercel.');
    }
    process.exit(1);
}

console.log(`Resend accepted it (id ${data?.id}). If it doesn't arrive, look it up in Resend > Emails to see whether it was delivered, bounced or marked as spam.`);
