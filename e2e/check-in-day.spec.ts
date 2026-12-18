import { expect, test } from '@playwright/test';
import { PrismaClient } from '@prisma/client';

import { encryptDoorCode } from '../app/libs/doorCode';
import { appEnv, E2E_DATABASE_URL, HOST } from './env';
import { emailTo } from './helpers';

// The check-in cron (#58, #59) on check-in day, against a real MongoDB. A
// booking request saved by Prisma has no checkInEmailSentAt or
// hostReminderSentAt field at all, so this catches filters that only match
// null. Self-contained: creates its own booking and removes it afterwards.

const GUEST = 'checkin-guest@example.test';
const prisma = new PrismaClient({ datasources: { db: { url: E2E_DATABASE_URL } } });
let requestId = '';

test.afterAll(async () => {
    if (requestId) await prisma.bookingRequest.deleteMany({ where: { id: requestId } });
    await prisma.listingGuestInfo.updateMany({ data: { checkInTime: '15:00' } });
    await prisma.$disconnect();
});

test('the check-in job sends the door code on check-in day, once', async ({ request }) => {
    const listing = await prisma.listing.findFirstOrThrow({ where: { title: 'Stonefield Park' } });
    // The email goes 30 minutes before check-in; a midnight check-in makes it due whenever this runs
    await prisma.listingGuestInfo.update({ where: { listingId: listing.id }, data: { checkInTime: '00:00' } });

    // Today's UK date at UTC midnight, as stay dates are stored
    const ukToday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date());
    const start = new Date(`${ukToday}T00:00:00.000Z`);
    const end = new Date(start.getTime() + 2 * 24 * 60 * 60 * 1000);

    const created = await prisma.bookingRequest.create({
        data: {
            listingId: listing.id,
            guestName: 'Check-in Guest',
            guestEmail: GUEST,
            guestPhone: '07700 900000',
            guestCount: 2,
            startDate: start,
            endDate: end,
            nights: 2,
            totalPrice: 300,
            status: 'ACCEPTED',
            paymentReference: 'MC-CHECK1',
            paymentStatus: 'PAID',
            paidAt: new Date(),
            doorCodeEncrypted: encryptDoorCode('5937', appEnv.DOOR_CODE_SECRET),
            doorCodeSetAt: new Date(),
        },
    });
    requestId = created.id;

    const cron = () => request.get('/api/cron/check-in', { headers: { Authorization: `Bearer ${appEnv.CRON_SECRET}` } });

    const first = await cron();
    expect(first.status()).toBe(200);
    expect(await first.json()).toMatchObject({ checkInEmails: 1, reminders: 1 });

    const checkIn = await emailTo(GUEST, 'check-in details');
    expect(checkIn.html).toContain('5937');
    expect(checkIn.html).toContain('1 Test Street, Maidenhead');
    expect(checkIn.html).toContain('Quiet hours 23:00 to 07:00');
    await emailTo(HOST.email, 'Set the lockbox: Check-in Guest');

    const saved = await prisma.bookingRequest.findUniqueOrThrow({ where: { id: requestId } });
    expect(saved.checkInEmailSentAt).not.toBeNull();
    expect(saved.hostReminderSentAt).not.toBeNull();

    // A second run (or a retry by Vercel) sends nothing more
    expect(await (await cron()).json()).toMatchObject({ checkInEmails: 0, reminders: 0 });
});
