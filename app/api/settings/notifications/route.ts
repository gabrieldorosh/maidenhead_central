import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { requireAdmin } from '@/app/libs/admin';
import { adminEmailsFromEnv, validateNotificationEmails } from '@/app/libs/notificationEmails';
import { SITE_SETTINGS_KEY, getSavedNotificationEmails } from '@/app/libs/notificationEmails.server';

/** Admin reads who gets booking request emails. */
export async function GET() {
    const { response } = await requireAdmin();
    if (response) return response;
    const saved = await getSavedNotificationEmails();
    return NextResponse.json(
        { emails: saved.length ? saved : adminEmailsFromEnv(), isDefault: saved.length === 0 },
        { headers: { 'Cache-Control': 'no-store' } }
    );
}

/** Admin replaces the list. */
export async function PUT(request: Request) {
    const { response } = await requireAdmin();
    if (response) return response;
    const body = await request.json().catch(() => null);
    const result = validateNotificationEmails(body?.emails);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });

    const settings = await prisma.siteSettings.upsert({
        where: { key: SITE_SETTINGS_KEY },
        create: { key: SITE_SETTINGS_KEY, notificationEmails: result.emails },
        update: { notificationEmails: result.emails },
        select: { notificationEmails: true },
    });
    return NextResponse.json({ emails: settings.notificationEmails, isDefault: false });
}
