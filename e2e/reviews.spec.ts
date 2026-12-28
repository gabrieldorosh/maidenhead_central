import { expect, test } from '@playwright/test';
import { PrismaClient } from '@prisma/client';

import { payToken } from '../app/libs/payLink';
import { reviewToken } from '../app/libs/reviewLink';
import { appEnv, E2E_DATABASE_URL, HOST } from './env';
import { emailTo, logIn } from './helpers';

// A guest's review from the thank-you email to the home's page, and a host
// taking it down. Creates its own bookings and removes them afterwards.

const GUEST = 'review-guest@example.test';
const DAY = 24 * 60 * 60 * 1000;
const prisma = new PrismaClient({ datasources: { db: { url: E2E_DATABASE_URL } } });
let listingId = '';

const midnight = (days: number) => new Date(Math.floor(Date.now() / DAY) * DAY + days * DAY);
const book = (startDate: Date, endDate: Date) => prisma.bookingRequest.create({
    data: {
        listingId, guestName: 'Rowan Surname', guestEmail: GUEST, guestPhone: '07700 900000', guestCount: 2,
        startDate, endDate, nights: 3, totalPrice: 450, status: 'ACCEPTED', paymentStatus: 'PAID', paidAt: startDate,
    },
});

test.beforeAll(async () => {
    process.env.NEXTAUTH_SECRET = appEnv.NEXTAUTH_SECRET;
    listingId = (await prisma.listing.findFirstOrThrow({ where: { title: 'Stonefield Park' } })).id;
});

test.afterAll(async () => {
    await prisma.review.deleteMany({ where: { listingId } });
    await prisma.bookingRequest.deleteMany({ where: { guestEmail: GUEST } });
    await prisma.$disconnect();
});

test('a guest reviews their stay from the thank-you email, and a host can take it down', async ({ page, request }) => {
    await page.goto(`/listings/${listingId}`);
    await expect(page.getByRole('heading', { name: 'About this home' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Guest reviews' })).toHaveCount(0);

    const stay = await book(midnight(-4), midnight(-1));
    expect((await request.get('/api/cron/check-in', { headers: { Authorization: `Bearer ${appEnv.CRON_SECRET}` } })).ok()).toBe(true);
    const link = (await emailTo(GUEST, 'Thank you for staying')).html.match(/\/review\/[a-f0-9-]+/)![0];
    expect(link).toBe(`/review/${reviewToken(stay.id)}`);

    await page.goto(link);
    await page.getByRole('button', { name: 'Post review' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Choose how many stars' })).toBeVisible();
    await page.getByRole('radio', { name: '2 stars' }).check({ force: true });
    await page.getByLabel('Your review').last().fill('The boiler was noisy, but the garden was lovely.');
    await expect(page.getByLabel('Name to show')).toHaveValue('Rowan');
    await page.getByRole('button', { name: 'Post review' }).click();
    await expect(page.getByText('Your review is on our website now.')).toBeVisible();

    // Only once per stay
    const again = await request.post('/api/reviews', { data: { token: reviewToken(stay.id), rating: 5, text: 'A second review here.', name: 'Rowan' } });
    expect(again.status()).toBe(409);

    // Low scores show like any other; the surname and booking id never reach the page
    await page.goto(`/listings/${listingId}`);
    const section = page.locator('#reviews');
    await expect(section.getByText('The boiler was noisy')).toBeVisible();
    await expect(section.getByText('2.0 out of 5 from 1 review.')).toBeVisible();
    const html = await page.content();
    expect(html).not.toContain('Surname');
    expect(html).not.toContain(stay.id);

    await logIn(page, HOST);
    await page.goto(`/listings/${listingId}/manage`);
    await page.getByRole('button', { name: 'Take down the review from Rowan' }).click();
    await page.getByRole('button', { name: 'It has private details in it' }).click();
    await expect(page.getByText('Taken down: it has private details in it')).toBeVisible();
    await page.goto(`/listings/${listingId}`);
    await expect(page.getByRole('heading', { name: 'About this home' })).toBeVisible();
    await expect(page.locator('#reviews')).toHaveCount(0);
});

test("reviews can't be left without a finished stay", async ({ page, request }) => {
    const upcoming = await book(midnight(200), midnight(203));
    const review = { rating: 5, text: 'Never actually stayed here.', name: 'Rowan' };
    for (const token of [reviewToken(upcoming.id), payToken(upcoming.id), upcoming.id, undefined]) {
        expect((await request.post('/api/reviews', { data: { token, ...review } })).status()).toBe(404);
    }
    await page.goto(`/review/${reviewToken(upcoming.id)}`);
    await expect(page.getByRole('heading', { name: "We can't find that page" })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Post review' })).toHaveCount(0);
    expect((await request.patch(`/api/reviews/${upcoming.id}`, { data: { hiddenReason: 'fake' } })).status()).toBe(401);
});
