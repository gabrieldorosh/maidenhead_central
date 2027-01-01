import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test } from '@playwright/test';
import { PrismaClient } from '@prisma/client';

import { appEnv, E2E_DATABASE_URL, HOST, MOCK_RESEND_PORT, STAFF_OUTSIDER } from './env';
import { clearEmails, emailTo, logIn, sentEmails } from './helpers';

// Things that must hold however the site is used: private routes stay private,
// a home is never booked twice, and an email outage loses nothing. Each test
// removes what it made.

const prisma = new PrismaClient({ datasources: { db: { url: E2E_DATABASE_URL } } });
const DAY = 24 * 60 * 60 * 1000;
const made: string[] = [];
const outage = (on: boolean) => fetch(`http://localhost:${MOCK_RESEND_PORT}/__outage/${on ? 'on' : 'off'}`);
const stay = (from: number, nights: number) => {
    const startDate = new Date(Math.floor(Date.now() / DAY) * DAY + from * DAY);
    return { startDate, endDate: new Date(startDate.getTime() + nights * DAY), nights };
};
const stonefield = () => prisma.listing.findFirstOrThrow({ where: { title: 'Stonefield Park' } });
const cron = (request: import('@playwright/test').APIRequestContext) =>
    request.get('/api/cron/check-in', { headers: { Authorization: `Bearer ${appEnv.CRON_SECRET}` } });

async function pendingRequest(guest: string, dates: ReturnType<typeof stay>) {
    const { id: listingId } = await stonefield();
    const request = await prisma.bookingRequest.create({
        data: { listingId, guestName: guest, guestEmail: `${guest.toLowerCase().replace(/\W/g, '')}@example.test`, guestPhone: '07700 900000', guestCount: 2, totalPrice: 300, ...dates },
    });
    made.push(request.id);
    return request;
}

test.afterEach(async () => {
    await outage(false);
    const requests = await prisma.bookingRequest.findMany({ where: { id: { in: made.splice(0) } } });
    await prisma.reservation.deleteMany({ where: { id: { in: requests.flatMap((r) => r.reservationId ?? []) } } });
    await prisma.bookingRequest.deleteMany({ where: { id: { in: requests.map((r) => r.id) } } });
});
test.afterAll(() => prisma.$disconnect());

// Routes anyone may use. Any other route has to refuse, including ones added later.
const PUBLIC = new Set([
    'booking-request', 'enquiries', 'health', 'register', 'verify-email', 'password-reset', 'password-reset/confirm',
    'up', 'error-report', 'reviews', 'pay/[token]/checkout', 'pay/[token]/sumup', 'calendar/export/[file]',
]);

function apiRoutes(folder = 'app/api', path = ''): { path: string; methods: string[] }[] {
    return readdirSync(folder).flatMap((name) => {
        const full = join(folder, name);
        if (statSync(full).isDirectory()) return apiRoutes(full, path ? `${path}/${name}` : name);
        if (name !== 'route.ts') return [];
        const methods = [...readFileSync(full, 'utf8').matchAll(/export async function (GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => m[1]);
        return [{ path, methods }];
    });
}

test('every private route refuses visitors and ordinary accounts', async ({ page, request }) => {
    const { id } = await stonefield();
    const routes = apiRoutes().filter(({ path }) => !PUBLIC.has(path));
    expect(routes.length).toBeGreaterThan(20);
    const answers = async (who: import('@playwright/test').APIRequestContext) => {
        const wrong: string[] = [];
        for (const { path, methods } of routes) {
            for (const method of methods) {
                const url = `/api/${path.replace(/\[\w+\]/g, id)}`;
                const status = (await who.fetch(url, { method, data: method === 'GET' ? undefined : { action: 'accept', paid: true } })).status();
                // 404: demo only, or "not yours", which doesn't say whether it exists
                if (![401, 403, 404].includes(status)) wrong.push(`${method} ${url}: ${status}`);
            }
        }
        return wrong;
    };
    expect(await answers(request)).toEqual([]);

    await logIn(page, STAFF_OUTSIDER);
    // Saving a favourite is the one thing an ordinary account may do
    expect((await answers(page.request)).filter((line) => !line.includes('/api/favourites/'))).toEqual([]);
    await prisma.user.update({ where: { email: STAFF_OUTSIDER.email }, data: { favouriteIds: [] } });
    expect(await stonefield()).toMatchObject({ id, visibility: 'published' });
});

test('ten hosts accepting clashing requests at once: one booking', async ({ page }) => {
    await logIn(page, HOST);
    for (const round of [0, 1, 2]) {
        const requests = [];
        // Each overlaps all the others by at least a night
        for (let i = 0; i < 10; i++) requests.push(await pendingRequest(`Racer ${round} ${i}`, stay(500 + round * 40 + i, 12)));
        const answers = await Promise.all(requests.map(({ id }) =>
            page.request.patch(`/api/booking-requests/${id}`, { data: { action: 'accept', skipCalendarCheck: true } })));
        expect(answers.filter((r) => r.ok())).toHaveLength(1);
        expect(answers.filter((r) => r.status() === 409)).toHaveLength(9);
        const { id: listingId } = await stonefield();
        expect(await prisma.reservation.count({ where: { listingId, startDate: { gte: stay(500 + round * 40, 1).startDate, lt: stay(512 + round * 40, 1).startDate } } })).toBe(1);
    }
});

test('an email outage loses nothing: the hosts and guest are told once it ends', async ({ request }) => {
    const { id: listingId } = await stonefield();
    const dates = stay(620, 3);
    const send = () => request.post('/api/booking-request', {
        data: {
            listingId, startDate: dates.startDate.toISOString().slice(0, 10), endDate: dates.endDate.toISOString().slice(0, 10), acceptedTerms: true,
            guestInfo: { name: 'Olive Outage', email: 'olive@example.test', phone: '07700 900000', guestCount: 2 },
        },
    });
    await clearEmails();
    await outage(true);
    const first = await send();
    expect(first.ok()).toBe(true);
    const { requestId } = await first.json();
    made.push(requestId);
    // Sent again on a bad connection: still one request
    expect(await (await send()).json()).toMatchObject({ requestId });
    expect(await prisma.bookingRequest.count({ where: { guestEmail: 'olive@example.test' } })).toBe(1);

    await prisma.bookingRequest.update({ where: { id: requestId }, data: { createdAt: new Date(Date.now() - 90 * 60_000) } });
    expect((await cron(request)).status()).toBe(500);
    expect((await (await request.get('/api/health')).json()).checks).toMatchObject({ guestEmailJob: 'failing', requestEmails: 'failing' });

    await outage(false);
    expect(await (await cron(request)).json()).toMatchObject({ requestEmails: 1, errors: [] });
    await emailTo(HOST.email, 'New Booking Request');
    await emailTo('olive@example.test', 'Booking request received');
    expect((await (await request.get('/api/health')).json()).checks).toMatchObject({ guestEmailJob: 'ok', requestEmails: 'ok' });
    const count = (await sentEmails()).length;
    await cron(request);
    expect(await sentEmails()).toHaveLength(count);
});

test('a home with bookings can be archived but not deleted', async ({ page }) => {
    const request = await pendingRequest('Keeper Record', stay(660, 2));
    await prisma.bookingRequest.update({ where: { id: request.id }, data: { status: 'ACCEPTED' } });
    await logIn(page, HOST);
    const answer = await page.request.delete(`/api/listings/${request.listingId}`);
    expect(answer.status()).toBe(409);
    expect((await answer.json()).error).toContain('Archive it instead');
    expect(await prisma.listing.count({ where: { id: request.listingId } })).toBe(1);
});

test('odd search links show the homepage, not an error', async ({ page }) => {
    for (const query of ['guestCount=abc', 'guestCount=1e99', 'locationValue=a&locationValue=b', 'category=x&category=y', 'userId=1', 'startDate=x&endDate=y', 'roomCount=-1&bathroomCount=0.5']) {
        await page.goto(`/?${query}`);
        await expect(page.getByText(/Stonefield Park|No homes/i).first(), query).toBeVisible();
    }
});

test('pages only run scripts the site put there', async ({ page }) => {
    const blocked: string[] = [];
    page.on('console', (message) => { if (/Content Security Policy/.test(message.text())) blocked.push(message.text()); });
    const response = await page.goto('/');
    expect(response!.headers()['content-security-policy']).toContain("'strict-dynamic'");
    expect(response!.headers()['x-powered-by']).toBeUndefined();
    await expect(page.getByRole('article').first()).toBeVisible();
    expect(blocked).toEqual([]);

    // Something slipped into the page can't run
    await page.evaluate(() => {
        document.body.insertAdjacentHTML('beforeend', '<img src="data:," onerror="window.hacked = true">');
    });
    await expect.poll(() => blocked.length).toBeGreaterThan(0);
    expect(await page.evaluate(() => (window as unknown as { hacked?: boolean }).hacked)).toBeUndefined();
});
