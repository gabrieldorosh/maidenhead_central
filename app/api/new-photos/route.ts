import { NextResponse } from 'next/server';

import { requireAdmin } from '@/app/libs/admin';
import plan from '@/app/new-photos/plan.json';

const PHOTOS = 'https://raw.githubusercontent.com/gabrieldorosh/maidenhead_central/013ed6a7806d0f249ab492b4ffcb388c2b072a15';
const FILES = new Set(Object.values(plan).flatMap(({ photos }) => photos.flatMap((photo) => ('file' in photo && photo.file) || [])));

// Hands an edited photo to the one-off New photos page, only for files in its list
export async function GET(request: Request) {
    const { response } = await requireAdmin();
    if (response) return response;

    const file = new URL(request.url).searchParams.get('file') ?? '';
    if (!FILES.has(file)) return NextResponse.json({ error: 'Photo not found' }, { status: 404 });

    const photo = await fetch(`${PHOTOS}/${file}`, { cache: 'no-store' });
    if (!photo.ok) return NextResponse.json({ error: 'Photo not found' }, { status: 502 });
    return new NextResponse(await photo.arrayBuffer(), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store' } });
}
