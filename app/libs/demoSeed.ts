import bcrypt from 'bcrypt';
import type { PrismaClient } from '@prisma/client';

import { DEMO_ACCOUNTS, DEMO_PASSWORD, isDemoMode } from './demo';
import { encryptDoorCode } from './doorCode';
import { generatePaymentReference, PAYMENT_STATUS, referencePropertyCode } from './payments';
import { quoteStay } from './pricing';
import { RESERVATION_SOURCE } from './reservationSource';
import { turnoverKey } from './cleaningSchedule';
import { ukDateKey } from './ukTime';
import { SITE_SETTINGS_KEY } from './notificationEmails.server';

// Sample data for the demo site (#88). Resetting wipes the demo database and
// fills it again, so it must never run against the live database. Three
// checks stop that: DEMO_MODE must be on, the live homes' ids must be absent,
// and the database must be empty or already hold the demo host account.

// Ids of the real homes in the live database
const LIVE_LISTING_IDS = ['67670d6dbb29f3bad8b4e856', '6767152367163c0d2200739c', '6766c2f0578a4d1595f78468'];

const DAY_MS = 24 * 60 * 60 * 1000;

// A stay date (UTC midnight) a number of days from today
function day(offset: number, now: Date): Date {
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    return new Date(today + offset * DAY_MS);
}

const photos = (folder: string) => [1, 2, 3, 4, 5, 6].map((n) => `/demo/${folder}/0${n}.jpg`);

export class DemoResetRefused extends Error {}

export async function canResetDemo(prisma: PrismaClient): Promise<{ ok: true } | { ok: false; reason: string }> {
    if (!isDemoMode()) return { ok: false, reason: 'DEMO_MODE is not on' };

    const liveHome = await prisma.listing.findFirst({ where: { id: { in: LIVE_LISTING_IDS } }, select: { id: true } });
    if (liveHome) return { ok: false, reason: 'This looks like the live database (it has the real homes)' };

    const [listingCount, demoHost] = await Promise.all([
        prisma.listing.count(),
        prisma.user.findUnique({ where: { email: DEMO_ACCOUNTS[0].email }, select: { id: true } }),
    ]);
    if (listingCount > 0 && !demoHost) {
        return { ok: false, reason: 'The database has homes but no demo host account, so it may not be the demo database' };
    }

    return { ok: true };
}

// True when the demo database has never been filled
export async function isDemoDatabaseEmpty(prisma: PrismaClient): Promise<boolean> {
    const [users, listings] = await Promise.all([prisma.user.count(), prisma.listing.count()]);
    return users === 0 && listings === 0;
}

export async function resetDemoData(prisma: PrismaClient, now = new Date()) {
    const check = await canResetDemo(prisma);
    if (!check.ok) throw new DemoResetRefused(`Demo reset refused: ${check.reason}`);

    // Children first
    await prisma.demoEmail.deleteMany();
    await prisma.siteSettings.deleteMany();
    await prisma.cleanAssignment.deleteMany();
    await prisma.cleanerScheduleSnapshot.deleteMany();
    await prisma.emailVerificationToken.deleteMany();
    await prisma.loginAttempt.deleteMany();
    await prisma.loginCode.deleteMany();
    await prisma.review.deleteMany();
    await prisma.bookingRequest.deleteMany();
    await prisma.reservation.deleteMany();
    await prisma.listingCalendarFeed.deleteMany();
    await prisma.listingGuestInfo.deleteMany();
    await prisma.listing.deleteMany();
    await prisma.account.deleteMany();
    await prisma.user.deleteMany();

    const hashedPassword = await bcrypt.hash(DEMO_PASSWORD, 10);
    const [hostAccount, cleanerAccount, guestAccount] = DEMO_ACCOUNTS;
    const makeUser = (account: (typeof DEMO_ACCOUNTS)[number]) =>
        prisma.user.create({
            data: { name: account.name, email: account.email, hashedPassword, emailVerified: now, role: account.role },
        });
    const host = await makeUser(hostAccount);
    const cleaner = await makeUser(cleanerAccount);
    const guest = await makeUser(guestAccount);

    const homes = [
        {
            key: 'stonefield',
            title: 'Stonefield Park',
            description:
                'A bright, modern family home a short walk from Maidenhead town centre and the station. ' +
                'Two bedrooms, a sunny garden and free parking. This is a demo listing with sample details.',
            category: 'Modern',
            roomCount: 2,
            bathroomCount: 1,
            guestCount: 5,
            price: 150,
            minStay: 2,
            includedGuests: 4,
            extraGuestFee: 20,
            cleaningFee: 160,
            badge: 'Most popular',
            address: '1 Demo Close, Maidenhead SL6 1AA',
            extras: [
                { id: 'cot', name: 'Travel cot', price: 10, per: 'stay' },
                { id: 'highchair', name: 'High chair', price: 5, per: 'stay' },
            ],
        },
        {
            key: 'hightown',
            title: 'High Town Road',
            description:
                'A characterful Victorian terrace on one of Maidenhead\'s best-loved streets, with cafes and the park nearby. ' +
                'This is a demo listing with sample details.',
            category: 'Town Centre',
            roomCount: 3,
            bathroomCount: 1,
            guestCount: 6,
            price: 120,
            minStay: 2,
            includedGuests: 4,
            extraGuestFee: 25,
            cleaningFee: 120,
            badge: null,
            address: '2 Demo Road, Maidenhead SL6 2BB',
            extras: [{ id: 'cot', name: 'Travel cot', price: 10, per: 'stay' }],
        },
        {
            key: 'edith',
            title: 'Edith Road',
            description:
                'A large detached house for big groups and family gatherings: seven bedrooms, a big garden and parking for five cars. ' +
                'This is a demo listing with sample details.',
            category: 'Lux',
            roomCount: 7,
            bathroomCount: 5,
            guestCount: 16,
            price: 493.2,
            minStay: 3,
            includedGuests: 6,
            extraGuestFee: 30,
            cleaningFee: 250,
            badge: 'Sleeps 16',
            address: '3 Demo Avenue, Maidenhead SL6 3CC',
            extras: [
                { id: 'room', name: 'Extra room', price: 40, per: 'night' },
                { id: 'cot', name: 'Travel cot', price: 10, per: 'stay' },
                { id: 'highchair', name: 'High chair', price: 5, per: 'stay' },
            ],
        },
    ];

    const listings: Record<string, { id: string; title: string; price: number; cleaningFee: number; address: string; includedGuests: number; extraGuestFee: number }> = {};

    for (const [index, home] of homes.entries()) {
        const [cover, ...gallery] = photos(home.key);
        const listing = await prisma.listing.create({
            data: {
                title: home.title,
                description: home.description,
                imageSrc: cover,
                images: gallery,
                badge: home.badge,
                areaName: 'Maidenhead',
                areaLat: 51.52 + index * 0.005,
                areaLng: -0.72 + index * 0.005,
                category: home.category,
                roomCount: home.roomCount,
                bathroomCount: home.bathroomCount,
                guestCount: home.guestCount,
                locationValue: 'GB',
                userId: host.id,
                price: home.price,
                includedGuests: home.includedGuests,
                extraGuestFee: home.extraGuestFee,
                cleaningFee: home.cleaningFee,
                extras: home.extras,
                discounts: home.key === 'stonefield'
                    ? [{ id: 'week', label: 'Week offer', percent: 10, minNights: 7 }]
                    : [],
                minStay: home.minStay,
                visibility: 'published',
            },
        });
        await prisma.listingGuestInfo.create({
            data: {
                listingId: listing.id,
                address: home.address,
                checkInTime: '16:00',
                checkOutTime: '10:00',
                arrivalInstructions: 'Self check-in with the lockbox by the front door. Your code is at the top of this email.',
                houseRules: 'No pets\nNo smoking or vaping\nQuiet hours 23:00 to 07:00',
                wifiName: `Demo-${home.key}`,
                wifiPassword: 'demo-wifi',
            },
        });
        listings[home.key] = {
            id: listing.id,
            title: listing.title,
            price: home.price,
            cleaningFee: home.cleaningFee,
            address: home.address,
            includedGuests: home.includedGuests,
            extraGuestFee: home.extraGuestFee,
        };
    }

    await prisma.user.update({
        where: { id: cleaner.id },
        data: { cleanerListingIds: Object.values(listings).map((l) => l.id), cleanerPay: 60 },
    });
    await prisma.user.update({
        where: { id: guest.id },
        data: { favouriteIds: [listings.stonefield.id] },
    });

    const guests = [
        { name: 'Demo Guest', email: guestAccount.email, phone: '07700 900001' },
        { name: 'Sam Taylor', email: 'sam@demo.maidenhead.test', phone: '07700 900002' },
        { name: 'Priya Shah', email: 'priya@demo.maidenhead.test', phone: '07700 900003' },
        { name: 'Tom Evans', email: 'tom@demo.maidenhead.test', phone: '07700 900004' },
        { name: 'Grace Lee', email: 'grace@demo.maidenhead.test', phone: '07700 900005' },
    ];

    type State = 'pending' | 'awaiting' | 'paid' | 'declined' | 'cancelled';
    const requests: { home: string; from: number; nights: number; guests: number; who: number; state: State; message?: string; doorCode?: string; hostMessage?: string }[] = [
        { home: 'stonefield', from: 21, nights: 3, guests: 2, who: 0, state: 'pending', message: 'Visiting family for the weekend. Is early check-in possible?' },
        { home: 'edith', from: 40, nights: 3, guests: 10, who: 1, state: 'pending', message: 'A family reunion, with two small children.' },
        { home: 'hightown', from: 14, nights: 3, guests: 4, who: 2, state: 'awaiting' },
        { home: 'stonefield', from: 1, nights: 3, guests: 3, who: 3, state: 'paid', doorCode: '4821' },
        { home: 'edith', from: -10, nights: 4, guests: 12, who: 4, state: 'paid', doorCode: '7305' },
        { home: 'hightown', from: 30, nights: 2, guests: 6, who: 1, state: 'declined', hostMessage: 'Sorry, those dates are no longer free.' },
        { home: 'stonefield', from: 50, nights: 4, guests: 2, who: 2, state: 'cancelled' },
    ];

    // Door codes need DOOR_CODE_SECRET; without it the sample bookings just have none
    const encrypt = (code?: string) => {
        if (!code) return undefined;
        try {
            return encryptDoorCode(code);
        } catch {
            return undefined;
        }
    };

    for (const request of requests) {
        const home = listings[request.home];
        const who = guests[request.who];
        const startDate = day(request.from, now);
        const endDate = day(request.from + request.nights, now);
        const extraGuests = Math.max(0, request.guests - home.includedGuests);
        const nightly = home.price + extraGuests * home.extraGuestFee;
        const quote = quoteStay(request.nights, nightly, { cleaningFee: home.cleaningFee });
        const accepted = request.state === 'awaiting' || request.state === 'paid';
        const createdAt = new Date(Math.min(now.getTime(), startDate.getTime()) - 7 * DAY_MS);

        const doorCodeEncrypted = encrypt(request.doorCode);
        let reservationId: string | undefined;
        if (accepted) {
            const reservation = await prisma.reservation.create({
                data: {
                    userId: host.id,
                    listingId: home.id,
                    startDate,
                    endDate,
                    totalPrice: quote.total,
                    source: RESERVATION_SOURCE.WEBSITE,
                },
            });
            reservationId = reservation.id;
        }

        await prisma.bookingRequest.create({
            data: {
                listingId: home.id,
                guestName: who.name,
                guestEmail: who.email,
                guestPhone: who.phone,
                guestCount: request.guests,
                startDate,
                endDate,
                nights: request.nights,
                totalPrice: quote.total,
                discountAmount: quote.discount,
                cleaningFee: quote.cleaningFee,
                extras: [],
                message: request.message,
                termsAcceptedAt: createdAt,
                termsVersion: 'demo',
                status: request.state === 'pending' ? 'PENDING' : request.state === 'declined' ? 'DECLINED' : request.state === 'cancelled' ? 'CANCELLED' : 'ACCEPTED',
                hostMessage: request.hostMessage,
                decidedAt: request.state === 'pending' ? undefined : new Date(createdAt.getTime() + DAY_MS),
                reservationId,
                paymentReference: accepted
                    ? generatePaymentReference(referencePropertyCode(home.address, home.title), startDate)
                    : undefined,
                paymentStatus: request.state === 'paid' ? PAYMENT_STATUS.PAID : accepted ? PAYMENT_STATUS.AWAITING : undefined,
                paidAt: request.state === 'paid' ? new Date(createdAt.getTime() + 2 * DAY_MS) : undefined,
                receiptSentAt: request.state === 'paid' ? new Date(createdAt.getTime() + 2 * DAY_MS) : undefined,
                doorCodeEncrypted,
                doorCodeSetAt: doorCodeEncrypted ? new Date(createdAt.getTime() + 2 * DAY_MS) : undefined,
                checkInEmailSentAt: request.from < 0 ? startDate : undefined,
                createdAt,
            },
        });
    }

    // Other bookings on the calendars: as if synced from Airbnb, plus a
    // direct booking and dates closed by the host
    const others = [
        { home: 'stonefield', from: 7, nights: 4, source: RESERVATION_SOURCE.ICAL, icalUid: 'demo-airbnb-1' },
        { home: 'edith', from: 60, nights: 3, source: RESERVATION_SOURCE.ICAL, icalUid: 'demo-airbnb-2' },
        { home: 'hightown', from: 5, nights: 5, source: RESERVATION_SOURCE.MANUAL, guestName: 'Repeat guest (booked by phone)', price: 600 },
        { home: 'hightown', from: 25, nights: 3, source: RESERVATION_SOURCE.BLOCKED, note: 'Decorating' },
    ];
    for (const other of others) {
        await prisma.reservation.create({
            data: {
                userId: host.id,
                listingId: listings[other.home].id,
                startDate: day(other.from, now),
                endDate: day(other.from + other.nights, now),
                totalPrice: other.price ?? 0,
                source: other.source,
                icalUid: other.icalUid,
                guestName: other.guestName,
                note: other.note,
            },
        });
    }

    // New booking requests and reminders go to the demo host (shown in the demo inbox)
    await prisma.siteSettings.create({
        data: { key: SITE_SETTINGS_KEY, notificationEmails: [hostAccount.email] },
    });

    // The clean after the paid Stonefield Park stay, given to the demo cleaner
    const cleanDate = ukDateKey(day(4, now));
    await prisma.cleanAssignment.create({
        data: {
            key: turnoverKey({ listingId: listings.stonefield.id, checkOut: cleanDate }),
            listingId: listings.stonefield.id,
            date: cleanDate,
            cleanerId: cleaner.id,
            note: 'Next guests have a baby: please set up the travel cot.',
        },
    });
    // And the last one at Edith Road, a bigger home paid more than usual
    const pastCleanDate = ukDateKey(day(-6, now));
    await prisma.cleanAssignment.create({
        data: {
            key: turnoverKey({ listingId: listings.edith.id, checkOut: pastCleanDate }),
            listingId: listings.edith.id,
            date: pastCleanDate,
            cleanerId: cleaner.id,
            pay: 120,
        },
    });

    return { users: DEMO_ACCOUNTS.length, listings: homes.length, bookingRequests: requests.length };
}
