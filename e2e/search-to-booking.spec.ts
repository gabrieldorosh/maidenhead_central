import { PrismaClient } from '@prisma/client';
import { devices, expect, test } from '@playwright/test';

import { E2E_DATABASE_URL, HOST } from './env';
import { logIn } from './helpers';

// What a guest searched for follows them to the home, on a phone as well

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const [checkIn, checkOut] = [day(200), day(203)];

test('searched dates are filled in on the home page', async ({ page }) => {
    await page.goto(`/?guestCount=2&startDate=${checkIn}T00:00:00Z&endDate=${checkOut}T00:00:00Z`);
    const cardPrice = (await page.getByRole('article').filter({ hasText: 'Stonefield Park' }).innerText()).match(/£[\d,.]+(?= for 3 nights)/)![0];
    await page.getByRole('link', { name: 'Open Stonefield Park' }).click();
    await expect(page).toHaveURL(new RegExp(`startDate=${checkIn}&endDate=${checkOut}`));
    await expect(page.getByTestId('stay-total')).toHaveText(cardPrice);
    await expect(page.getByRole('button', { name: 'Reserve' })).toBeEnabled();
});

test('a home stays on screen once it has appeared', async ({ page }) => {
    await page.goto(`/?guestCount=2&startDate=${checkIn}T00:00:00Z&endDate=${checkOut}T00:00:00Z`);
    await page.waitForLoadState('networkidle');
    // Counts how often the page goes from shown to hidden while the rest of it loads
    const blinks = await page.evaluate(() => new Promise<number>((resolve) => {
        let shown = false;
        let count = 0;
        const start = performance.now();
        const look = () => {
            const about = [...document.querySelectorAll('h2')].find((h) => h.textContent === 'About this home');
            const now = !!about && about.getBoundingClientRect().height > 0;
            if (shown && !now) count++;
            shown = now;
            if (performance.now() - start < 2500) requestAnimationFrame(look);
            else resolve(shown ? count : -1);
        };
        document.querySelector<HTMLElement>('a[aria-label="Open Stonefield Park"]')!.click();
        look();
    }));
    expect(blinks).toBe(0);
});

test('dates in the past are left out', async ({ page }) => {
    await page.goto(`/listings/stonefield-park?startDate=${day(-5)}&endDate=${day(-2)}`);
    await expect(page.getByText('Choose your check-in date to see the price')).toBeVisible();
});

test('phones keep the price and next step in reach', async ({ browser }) => {
    const { defaultBrowserType: _, ...phone } = devices['iPhone 13'];
    const context = await browser.newContext(phone);
    const page = await context.newPage();
    const bar = page.getByTestId('phone-booking-bar');

    await page.goto('/listings/stonefield-park');
    await expect(bar).toBeHidden();
    await page.getByRole('heading', { name: "Where you'll be" }).scrollIntoViewIfNeeded();
    await bar.getByRole('button', { name: 'Choose dates' }).click();
    await expect(bar).toBeHidden();
    await expect(page.getByText('Choose your check-in date to see the price')).toBeInViewport();

    await page.goto(`/listings/stonefield-park?startDate=${checkIn}&endDate=${checkOut}`);
    await page.getByRole('heading', { name: "Where you'll be" }).scrollIntoViewIfNeeded();
    // Dates but no guests yet: the button leads to the question, not to a total
    await bar.getByRole('button', { name: 'Add guests' }).click();
    const guests = page.getByLabel('Guests', { exact: true });
    await expect(guests).toBeFocused();
    await expect(guests).toBeInViewport();
    await guests.selectOption('2');
    await page.getByRole('heading', { name: "Where you'll be" }).scrollIntoViewIfNeeded();
    await expect(bar).toContainText(`${await page.getByTestId('stay-total').textContent()} total`);
    await bar.getByRole('button', { name: 'Reserve' }).click();
    await expect(page.getByRole('button', { name: 'Send request' })).toBeVisible();
    await context.close();
});

test('what a home has: ticked by the host, listed for guests', async ({ page }) => {
    const list = page.getByRole('region', { name: 'What this home has' });
    await page.goto('/listings/stonefield-park');
    await expect(page.getByRole('heading', { name: 'About this home' })).toBeVisible();
    await expect(list).toHaveCount(0);

    await logIn(page, HOST);
    await page.goto('/listings/stonefield-park/manage');
    const form = page.getByRole('form', { name: 'What this home has' });
    await form.getByLabel('Wi-Fi').check();
    await form.getByLabel('Free parking').check();
    await form.getByRole('button', { name: 'Save list' }).click();
    await expect(page.getByText('List saved')).toBeVisible();

    await page.goto('/listings/stonefield-park');
    await expect(list.getByRole('listitem')).toHaveText(['Wi-Fi', 'Free parking']);
});

test('search engines get a sitemap without hidden homes', async ({ request }) => {
    const sitemap = await (await request.get('/sitemap.xml')).text();
    expect(sitemap).toContain('/listings/stonefield-park</loc>');
    expect(sitemap).not.toContain('high-town-road');
    expect(await (await request.get('/robots.txt')).text()).toContain('/sitemap.xml');
});

test('cards name every offer, then only the one the chosen dates get', async ({ page }) => {
    const prisma = new PrismaClient({ datasources: { db: { url: E2E_DATABASE_URL } } });
    const home = await prisma.listing.findFirstOrThrow({ where: { title: 'Stonefield Park' } });
    try {
        await prisma.listing.update({
            where: { id: home.id },
            data: {
                discounts: [
                    { id: 'winter', label: 'Winter offer', percent: 40, startDate: day(0), endDate: day(30) },
                    { id: 'weekly', label: 'Weekly stay', percent: 8, minNights: 7 },
                    { id: 'monthly', label: 'Monthly stay', percent: 20, minNights: 28 },
                ],
            },
        });
        const card = page.getByRole('article').filter({ hasText: 'Stonefield Park' });
        const search = (from: number, to: number) => `/?startDate=${day(from)}T00:00:00Z&endDate=${day(to)}T00:00:00Z`;

        await page.goto('/?guestCount=2');
        await expect(card).toContainText('Winter offer');
        await expect(card).toContainText('Weekly stay · 8% off');
        await expect(card).toContainText('Monthly stay · 20% off');

        await page.goto(search(200, 203));
        await expect(card).toContainText('for 3 nights');
        await expect(card).not.toContainText(/offer|% off/);

        await page.goto(search(200, 207));
        await expect(card).toContainText('Weekly stay');
        await expect(card).not.toContainText(/Winter offer|20% off/);
    } finally {
        await prisma.listing.update({ where: { id: home.id }, data: { discounts: home.discounts as never } });
        await prisma.$disconnect();
    }
});
