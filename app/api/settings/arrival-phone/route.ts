import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { requireAdmin } from '@/app/libs/admin';
import { SITE_SETTINGS_KEY } from '@/app/libs/notificationEmails.server';
import { whatsappNumber } from '@/app/libs/whatsapp';

/** Admin reads the number paid guests can ring. */
export async function GET() {
    const { response } = await requireAdmin();
    if (response) return response;
    const saved = await prisma.siteSettings.findUnique({ where: { key: SITE_SETTINGS_KEY }, select: { arrivalPhone: true } });
    return NextResponse.json({ number: saved?.arrivalPhone ?? null }, { headers: { 'Cache-Control': 'no-store' } });
}

/** Admin changes it: { number }. Empty removes it. */
export async function PUT(request: Request) {
    const { response } = await requireAdmin();
    if (response) return response;
    const body = await request.json().catch(() => null);
    if (typeof body?.number !== 'string') return NextResponse.json({ error: 'The number must be text' }, { status: 400 });
    const number = body.number.trim();
    // The same check as the WhatsApp number: a full UK or international number
    if (number && !whatsappNumber(number)) {
        return NextResponse.json({ error: 'Check the number. It should look like 07700 900123 or +44 7700 900123.' }, { status: 400 });
    }
    const data = { arrivalPhone: number || null };
    await prisma.siteSettings.upsert({ where: { key: SITE_SETTINGS_KEY }, create: { key: SITE_SETTINGS_KEY, ...data }, update: data });
    return NextResponse.json({ number: data.arrivalPhone });
}
