import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { requireAdmin } from '@/app/libs/admin';
import { SITE_SETTINGS_KEY } from '@/app/libs/notificationEmails.server';
import { validateWhatsApp } from '@/app/libs/whatsapp';
import { getWhatsAppSettings } from '@/app/libs/whatsapp.server';

const getHomes = () => prisma.listing.findMany({ select: { id: true, title: true }, orderBy: { title: 'asc' } });

/** Admin reads the WhatsApp numbers, with the homes that can have their own. */
export async function GET() {
    const { response } = await requireAdmin();
    if (response) return response;
    const [settings, listings] = await Promise.all([getWhatsAppSettings(), getHomes()]);
    return NextResponse.json({ ...settings, listings }, { headers: { 'Cache-Control': 'no-store' } });
}

/** Admin replaces the numbers. */
export async function PUT(request: Request) {
    const { response } = await requireAdmin();
    if (response) return response;
    const body = await request.json().catch(() => null);
    const result = validateWhatsApp(body, await getHomes());
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });

    const data = { whatsappNumber: result.settings.number, whatsappHomes: result.settings.homes };
    await prisma.siteSettings.upsert({
        where: { key: SITE_SETTINGS_KEY },
        create: { key: SITE_SETTINGS_KEY, ...data },
        update: data,
    });
    return NextResponse.json(result.settings);
}
