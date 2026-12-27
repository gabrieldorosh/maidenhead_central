import { APIRequestContext, expect, test } from '@playwright/test';
import { PrismaClient } from '@prisma/client';

import { payToken } from '../app/libs/payLink';
import { appEnv, E2E_DATABASE_URL, HOST, MOCK_SUMUP_PORT } from './env';
import { clearEmails, emailTo, logIn, sentEmails } from './helpers';
import type { MockCheckout } from './mockSumUp';

// Paying by card through SumUp, against a mock of its API. Each test makes
// its own booking and removes it.

const prisma = new PrismaClient({ datasources: { db: { url: E2E_DATABASE_URL } } });
const DAY = 24 * 60 * 60 * 1000;
const SUMUP = `http://localhost:${MOCK_SUMUP_PORT}`;
const TOTAL = 707.57;

process.env.NEXTAUTH_SECRET = appEnv.NEXTAUTH_SECRET;

async function acceptedBooking(guest: string, extra: object = {}) {
    const listing = await prisma.listing.findFirstOrThrow({ where: { title: 'Stonefield Park' } });
    const startDate = new Date(Math.floor(Date.now() / DAY) * DAY + 60 * DAY);
    const { id } = await prisma.bookingRequest.create({
        data: {
            listingId: listing.id, guestName: guest, guestEmail: 'card@example.test', guestPhone: '07700 900000', guestCount: 2,
            startDate, endDate: new Date(startDate.getTime() + 2 * DAY), nights: 2, totalPrice: TOTAL, status: 'ACCEPTED',
            paymentReference: 'MC1AACARD1', paymentStatus: 'AWAITING', ...extra,
        },
    });
    return { id, token: payToken(id) };
}

const booking = (id: string) => prisma.bookingRequest.findUniqueOrThrow({ where: { id } });
const start = (request: APIRequestContext, token: string) => request.post(`/api/pay/${token}/checkout`);
const sumUpCalls = (request: APIRequestContext, token: string) =>
    request.post(`/api/pay/${token}/sumup`, { data: { event_type: 'CHECKOUT_STATUS_CHANGED', id: 'anything' } });
const pay = (request: APIRequestContext, checkoutId: string) => request.post(`${SUMUP}/__pay/${checkoutId}`);
const checkoutsFor = async (id: string) => {
    const all = (await (await fetch(`${SUMUP}/__checkouts`)).json()) as MockCheckout[];
    return all.filter((c) => c.return_url.includes(id));
};
const cron = (request: APIRequestContext) =>
    request.get('/api/cron/check-in', { headers: { Authorization: `Bearer ${appEnv.CRON_SECRET}` } });

test.beforeEach(clearEmails);
test.afterEach(async () => {
    await fetch(`${SUMUP}/__down`, { method: 'POST', body: '{"down":false}' });
    await prisma.bookingRequest.deleteMany({ where: { guestEmail: 'card@example.test' } });
});
test.afterAll(() => prisma.$disconnect());

test('a guest pays by card and the booking is confirmed', async ({ page }) => {
    const { id, token } = await acceptedBooking('Cara Card');
    await page.goto(`/pay/${token}`);
    await expect(page.getByRole('heading', { name: 'Pay for your stay' })).toBeVisible();
    await page.getByRole('button', { name: 'Pay by bank transfer' }).click();
    await expect(page.getByText('00-00-00')).toBeVisible(); // bank transfer is still there

    // A declined card can be tried again
    await page.getByRole('button', { name: /^Pay by card/ }).click();
    await page.getByRole('button', { name: 'Decline' }).click();
    await expect(page.getByText('Payment failed')).toBeVisible();
    expect((await booking(id)).paymentStatus).toBe('AWAITING');

    await page.goto(`/pay/${token}`);
    await page.getByRole('button', { name: /^Pay by card/ }).click();
    await page.getByRole('button', { name: 'Pay', exact: true }).click();
    await page.getByRole('link', { name: 'Back to shop' }).click();
    await expect(page.getByRole('heading', { name: "You're booked" })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Pay by card/ })).toHaveCount(0);

    const checkouts = await checkoutsFor(id);
    expect(checkouts).toHaveLength(2);
    expect(checkouts[1]).toMatchObject({ amount: TOTAL, currency: 'GBP', merchant_code: 'ME2ETEST' });
    expect(await booking(id)).toMatchObject({ paymentStatus: 'PAID', cardPaidCheckoutId: checkouts[1].id, cardTransactionCode: `T${checkouts[1].id.toUpperCase()}` });
    expect((await emailTo('card@example.test', 'Payment received')).html).toContain('£707.57');
    await emailTo(HOST.email, 'Paid by card: Cara Card');

    // The host sees it, and can't undo it by hand
    await logIn(page, HOST);
    await page.goto('/bookings');
    const row = page.getByTestId('booking-row').filter({ hasText: 'Cara Card' });
    await row.getByRole('button').first().click();
    await expect(row.getByText(/^Paid by card/)).toBeVisible();
    await expect(row.getByRole('button', { name: 'Mark as not paid' })).toHaveCount(0);
    expect((await page.request.patch(`/api/booking-requests/${id}/payment`, { data: { paid: false } })).status()).toBe(409);
});

test('many messages at once confirm a payment only once', async ({ request }) => {
    const { id, token } = await acceptedBooking('Molly Many');
    await start(request, token);
    const [checkout] = await checkoutsFor(id);
    await pay(request, checkout.id);
    const answers = await Promise.all(Array.from({ length: 6 }, () => sumUpCalls(request, token)));
    // Any that lost a race are told to try again
    expect(answers.map((a) => a.status()).filter((s) => s !== 204 && s !== 503)).toEqual([]);
    expect((await booking(id)).paymentStatus).toBe('PAID');
    await emailTo(HOST.email, 'Paid by card: Molly Many');
    expect((await sumUpCalls(request, token)).status()).toBe(204);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const subjects = (await sentEmails()).map((e) => e.subject);
    expect(subjects.filter((s) => s.startsWith('Payment received'))).toHaveLength(1);
    expect(subjects.filter((s) => s.startsWith('Paid by card'))).toHaveLength(1);
    expect(subjects.filter((s) => s.startsWith('Check a card payment'))).toHaveLength(0);
});

test('two tabs share one payment page', async ({ request }) => {
    const { id, token } = await acceptedBooking('Tina Tabs');
    const both = await Promise.all([start(request, token), start(request, token)]);
    expect(both.map((r) => r.status()).sort()).toEqual([200, 409]);
    const again = await start(request, token);
    const opened = await checkoutsFor(id);
    expect(opened).toHaveLength(1);
    expect((await again.json()).url).toBe(opened[0].hosted_checkout_url);
});

test('a message saying it is paid is not believed on its own', async ({ request }) => {
    const { id, token } = await acceptedBooking('Fay Fake');
    await start(request, token);
    expect((await sumUpCalls(request, token)).status()).toBe(204);
    expect((await request.get(`/pay/${token}?returned=1`)).ok()).toBe(true);
    expect((await booking(id)).paymentStatus).toBe('AWAITING');
});

test('a payment for the wrong amount is reported, not accepted', async ({ request }) => {
    const { id, token } = await acceptedBooking('Wendy Wrong');
    await start(request, token);
    const [checkout] = await checkoutsFor(id);
    await request.post(`${SUMUP}/__set/${checkout.id}`, { data: { amount: 1 } });
    await pay(request, checkout.id);
    await sumUpCalls(request, token);
    expect((await emailTo(HOST.email, 'Check a card payment: Wendy Wrong')).html).toContain("doesn't match");
    expect((await booking(id)).paymentStatus).toBe('AWAITING');
});

test('cancelling or marking paid closes the payment page, and a late payment is reported once', async ({ page, request }) => {
    const cancelled = await acceptedBooking('Colin Cancelled');
    const transferred = await acceptedBooking('Tom Transfer');
    await start(request, cancelled.token);
    await start(request, transferred.token);
    await logIn(page, HOST);
    expect((await page.request.patch(`/api/booking-requests/${cancelled.id}`, { data: { action: 'cancel' } })).ok()).toBe(true);
    expect((await page.request.patch(`/api/booking-requests/${transferred.id}/payment`, { data: { paid: true } })).ok()).toBe(true);
    await expect.poll(async () => (await checkoutsFor(cancelled.id))[0].status).toBe('EXPIRED');
    await expect.poll(async () => (await checkoutsFor(transferred.id))[0].status).toBe('EXPIRED');
    expect((await start(request, cancelled.token)).status()).toBe(409);
    expect((await start(request, transferred.token)).status()).toBe(409);

    // It went through anyway: the host is told to refund it
    await pay(request, (await checkoutsFor(cancelled.id))[0].id);
    await pay(request, (await checkoutsFor(transferred.id))[0].id);
    await sumUpCalls(request, cancelled.token);
    await sumUpCalls(request, transferred.token);
    expect((await emailTo(HOST.email, 'Check a card payment: Colin Cancelled')).html).toContain('no longer active');
    expect((await emailTo(HOST.email, 'Check a card payment: Tom Transfer')).html).toContain('already paid');
    await expect.poll(async () => (await booking(cancelled.id)).cardCheckouts[0].settled).toBe(true);
    await sumUpCalls(request, cancelled.token);
    expect((await sentEmails()).filter((e) => e.subject.includes('Colin Cancelled'))).toHaveLength(1);
});

test('when the host cancels just after a card payment, the refund is asked about', async ({ page, request }) => {
    const { id, token } = await acceptedBooking('Jo Justpaid');
    await start(request, token);
    await pay(request, (await checkoutsFor(id))[0].id);
    await logIn(page, HOST);
    const cancel = (data: object) => page.request.patch(`/api/booking-requests/${id}`, { data: { action: 'cancel', ...data } });
    expect((await cancel({})).status()).toBe(400);
    expect(await (await cancel({ cancelledBy: 'host' })).json()).toMatchObject({ status: 'CANCELLED', refundAmount: TOTAL });
});

test('the morning check finds a payment SumUp never reported', async ({ request }) => {
    const { id, token } = await acceptedBooking('Mo Missed', { paymentDueAt: new Date(Date.now() - 2 * DAY) });
    await start(request, token);
    await pay(request, (await checkoutsFor(id))[0].id);
    expect(await (await cron(request)).json()).toMatchObject({ cardPayments: 1, overdueNotices: 0 });
    expect((await booking(id)).paymentStatus).toBe('PAID');
});

test('when SumUp is down, the guest can still pay by bank transfer', async ({ page, request }) => {
    const { id, token } = await acceptedBooking('Dan Down');
    await start(request, token);
    await fetch(`${SUMUP}/__down`, { method: 'POST', body: '{"down":true}' });
    expect((await sumUpCalls(request, token)).status()).toBe(503); // so SumUp tries again
    await page.goto(`/pay/${token}`);
    await page.getByRole('button', { name: /^Pay by card/ }).click();
    await expect(page.getByRole('main').getByRole('alert')).toContainText('pay by bank transfer');
    await page.getByRole('button', { name: 'Pay by bank transfer' }).click();
    await expect(page.getByText('00-00-00')).toBeVisible();
    expect((await booking(id)).cardCheckoutLockedAt).toBeNull();
});

test('only a genuine link opens a booking', async ({ page, request }) => {
    const { id, token } = await acceptedBooking('Gina Genuine');
    const forged = `${id}-${'0'.repeat(32)}`;
    expect((await start(request, forged)).status()).toBe(404);
    expect((await sumUpCalls(request, forged)).status()).toBe(404);
    await page.goto(`/pay/${forged}`);
    await expect(page.getByText('Stonefield Park')).toHaveCount(0);
    await page.goto(`/pay/${token}`);
    await expect(page.getByText('Stonefield Park')).toBeVisible();
    await expect(page.getByText('00-00-00')).toHaveCount(0);
    await page.goto(`/pay/${token}?pay=bank`); // the email's other button
    await expect(page.getByText('00-00-00')).toBeVisible();
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute('content', /noindex/);
});
