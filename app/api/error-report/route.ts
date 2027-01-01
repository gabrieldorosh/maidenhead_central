import { after, NextResponse } from 'next/server';

import { cleanPath } from '@/app/libs/cleanPath';
import { deviceName, hidePersonal, reportError } from '@/app/libs/errorReports';
import { allowFromPlace, REQUEST_LIMITS } from '@/app/libs/loginLimit';
import { withinTime } from '@/app/libs/withinTime';

const WHAT: Record<string, string> = {
    page: "a page didn't load",
    script: 'something on a page broke',
    request: "the site couldn't do what they asked",
    login: "they couldn't log in",
};

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

// Errors visitors get in their browser, sent by app/libs/reportFromBrowser.ts.
// Anyone can post here, so it is limited and never answers with anything.
export async function POST(request: Request) {
    const done = new NextResponse(null, { status: 204 });
    const raw = await request.text().catch(() => '');
    if (raw.length > 5000) return done;
    let body: Record<string, unknown> | null = null;
    try { body = JSON.parse(raw); } catch { return done; }

    const what = typeof body?.kind === 'string' && Object.hasOwn(WHAT, body.kind) ? WHAT[body.kind] : null;
    const message = text(body?.message, 1000);
    if (!body || !what || !message) return done;

    const page = cleanPath(text(body.page, 500));
    const [, method, path] = text(body.request, 500).match(/^([A-Z]{3,7}) (\/\S*)$/) ?? [];
    const report = {
        what,
        page: method ? `${page} (${method} ${cleanPath(path)})` : page,
        message: hidePersonal(message).slice(0, 300),
        device: deviceName(request.headers.get('user-agent')),
    };

    after(async () => {
        // If the limit can't be checked the database is down, which reportError copes with
        const allowed = await withinTime(allowFromPlace('error-report', request.headers, REQUEST_LIMITS.errorReport), 5000).catch(() => true);
        if (allowed) await reportError(report);
    });
    return done;
}
