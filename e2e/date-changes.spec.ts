import { expect, test } from '@playwright/test';
import { PrismaClient } from '@prisma/client';

import { formatPounds } from '../app/libs/money';
import { payToken } from '../app/libs/payLink';
import { appEnv, E2E_DATABASE_URL, HOST, STAFF_OUTSIDER } from './env';
import { clearEmails, emailTo, logIn } from './helpers';

// Moving an accepted booking to other dates. Each test makes its own bookings, far ahead, and removes them.

const prisma = new PrismaClient({ datasources: { db: { url: E2E_DATABASE_URL } } });
const DAY = 24 * 60 * 60 * 1000;
const GUEST = 'mover@example.test';
process.env.NEXTAUTH_SECRET = appEnv.NEXTAUTH_SECRET;

const inDays = (days: number) => new Date((Math.floor(Date.now() / DAY) + days) * DAY);
const key = (days: number) => inDays(days).toISOString().slice(0, 10);

async function booked(guest: string, from: number, nights: number, extra: object = {}) {
    const listing = await prisma.listing.findFirstOrThrow({ where: { title: 'Stonefield Park' } });
    const stay = { listingId: listing.id, startDate: inDays(from), endDate: inDays(from + nights), totalPrice: 300 };
    const reservation = await prisma.reservation.create({ data: { ...stay, userId: listing.userId, source: 'website' } });
    return prisma.bookingRequest.create({
        data: {
            ...stay, nights, guestName: guest, guestEmail: GUEST, guestPhone: '07700 900000', guestCount: 2, status: 'ACCEPTED', reservationId: reservation.id,
            paymentReference: 'MC1AAMOVE1', paymentStatus: 'PAID', paidAt: inDays(-20), createdAt: inDays(-21), receiptSentAt: inDays(-20), ...extra,
        },
    });
}
const reload = (id: string) => prisma.bookingRequest.findUniqueOrThrow({ where: { id } });

test.beforeEach(clearEmails);
test.afterEach(async () => {
    const mine = await prisma.bookingRequest.findMany({ where: { guestEmail: GUEST } });
    await prisma.reservation.deleteMany({ where: { id: { in: mine.flatMap((b) => b.reservationId ?? []) } } });
    await prisma.bookingRequest.deleteMany({ where: { guestEmail: GUEST } });
});
test.afterAll(() => prisma.$disconnect());

test('a host moves a paid booking, and the guest pays the difference', async ({ page }) => {
    const booking = await booked('Mona Mover', 200, 2);
    await logIn(page, HOST);
    await page.goto('/bookings');
    const row = page.getByTestId('booking-row').filter({ hasText: 'Mona Mover' });
    await row.getByRole('button').first().click();
    await row.getByRole('button', { name: 'Change dates' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('New check-in').fill(key(230));
    await expect(dialog.getByLabel('New check-out')).toHaveValue(key(232)); // keeps its length
    await dialog.getByLabel('New check-out').fill(key(240));
    await expect(dialog.getByTestId('date-change-price')).toContainText('more.');
    await dialog.getByRole('button', { name: 'Change dates' }).click();
    // The tests can't reach Airbnb, so the host has to check it
    await dialog.getByRole('button', { name: 'Change anyway' }).click();
    await expect(page.getByText('Dates changed', { exact: true })).toBeVisible();

    const moved = await reload(booking.id);
    expect(moved).toMatchObject({ startDate: inDays(230), endDate: inDays(240), nights: 10, paymentStatus: 'AWAITING', paidBefore: 300, receiptSentAt: null });
    expect(moved.dateChanges).toMatchObject([{ startDate: inDays(200), totalPrice: 300 }]);
    expect(await prisma.reservation.findUniqueOrThrow({ where: { id: booking.reservationId! } })).toMatchObject({ startDate: inDays(230), endDate: inDays(240), totalPrice: moved.totalPrice });

    const due = formatPounds(moved.totalPrice - 300);
    expect((await emailTo(GUEST, 'Your dates have changed')).html).toContain(`please pay the ${due} difference`);
    await expect(row.getByText(`£300 paid, ${due} left`)).toBeVisible();

    await page.goto(`/pay/${payToken(booking.id)}`);
    await expect(page.getByText('Left to pay')).toBeVisible();
    await expect(page.getByText(due)).toBeVisible();

    await page.goto('/bookings');
    await row.getByRole('button').first().click();
    await row.getByRole('button', { name: 'Mark as paid' }).click();
    await emailTo(GUEST, 'Payment received');
    expect((await reload(booking.id)).paymentStatus).toBe('PAID');
});

test('moving never earns a bigger refund', async ({ page }) => {
    await logIn(page, HOST);
    const change = (id: string, from: number, to: number) =>
        page.request.post(`/api/booking-requests/${id}/dates`, { data: { startDate: key(from), endDate: key(to), skipCalendarCheck: true } });
    const cancel = async (id: string) =>
        (await (await page.request.patch(`/api/booking-requests/${id}`, { data: { action: 'cancel', cancelledBy: 'guest' } })).json()).refundAmount;

    // 5 days before check-in there's no refund, and moving far ahead doesn't bring it back
    const late = await booked('Lola Late', 5, 2);
    // As stored before bookings could be moved: MongoDB has no such fields at all
    await prisma.$runCommandRaw({ update: 'BookingRequest', updates: [{ q: { _id: { $oid: late.id } }, u: { $unset: { dateChanges: '', paidBefore: '' } } }] });
    expect((await change(late.id, 250, 252)).ok()).toBe(true);
    expect((await emailTo(GUEST, 'Your dates have changed')).html).toContain('can no longer be refunded');
    expect((await reload(late.id)).dateChanges).toHaveLength(1);
    expect(await cancel(late.id)).toBe(0);

    // A move to dearer dates that was never paid for: only what they paid counts
    const early = await booked('Edna Early', 200, 2);
    expect((await change(early.id, 250, 260)).ok()).toBe(true);
    expect(await cancel(early.id)).toBe(300);
    expect(await reload(early.id)).toMatchObject({ status: 'CANCELLED', paymentStatus: 'PAID', totalPrice: 300, refundAmount: 300 });
});

test('a new booking can be cancelled free the day after it is confirmed', async ({ page }) => {
    await logIn(page, HOST);
    const fresh = await booked('Fay Fresh', 10, 2, { paidAt: new Date(Date.now() - DAY), createdAt: inDays(-3) });
    const cancelled = await page.request.patch(`/api/booking-requests/${fresh.id}`, { data: { action: 'cancel', cancelledBy: 'guest' } });
    expect((await cancelled.json()).refundAmount).toBe(300);
});

test('taken dates and other people are refused', async ({ page, browser }) => {
    const booking = await booked('Tara Taken', 200, 3);
    await booked('Olga Other', 210, 3);
    await logIn(page, HOST);
    const url = `/api/booking-requests/${booking.id}/dates`;
    const taken = await page.request.post(url, { data: { startDate: key(211), endDate: key(214), preview: true } });
    expect(taken.status()).toBe(409);
    // Its own nights don't count as taken, and a preview changes nothing
    expect((await page.request.post(url, { data: { startDate: key(201), endDate: key(204), preview: true } })).ok()).toBe(true);
    expect((await reload(booking.id)).startDate).toEqual(inDays(200));

    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await logIn(otherPage, STAFF_OUTSIDER);
    expect((await otherPage.request.post(url, { data: { startDate: key(201), endDate: key(204) } })).status()).toBe(404);
    await other.close();
});
