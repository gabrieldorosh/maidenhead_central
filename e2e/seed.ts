import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

import { CLEANER, HOST, STAFF_OUTSIDER } from './env';

// Wipes the e2e database and creates a known starting point.
export async function resetAndSeed(databaseUrl: string) {
    const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
    try {
        // Children first
        await prisma.cleanAssignment.deleteMany();
        await prisma.errorReport.deleteMany();
        await prisma.siteSettings.deleteMany();
        await prisma.cleanerScheduleSnapshot.deleteMany();
        await prisma.bookingRequest.deleteMany();
        await prisma.reservation.deleteMany();
        await prisma.listingGuestInfo.deleteMany();
        await prisma.listing.deleteMany();
        await prisma.account.deleteMany();
        await prisma.emailVerificationToken.deleteMany();
        await prisma.loginAttempt.deleteMany();
        await prisma.loginCode.deleteMany();
        await prisma.user.deleteMany();

        const host = await prisma.user.create({
            data: {
                name: HOST.name,
                email: HOST.email,
                hashedPassword: await bcrypt.hash(HOST.password, 4),
                emailVerified: new Date(),
            },
        });
        await prisma.user.create({
            data: {
                name: STAFF_OUTSIDER.name,
                email: STAFF_OUTSIDER.email,
                hashedPassword: await bcrypt.hash(STAFF_OUTSIDER.password, 4),
                emailVerified: new Date(),
            },
        });

        const base = {
            imageSrc: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
            category: 'Modern',
            roomCount: 2,
            bathroomCount: 1,
            guestCount: 4,
            locationValue: 'GB',
            userId: host.id,
        };

        const stonefield = await prisma.listing.create({
            data: {
                ...base,
                title: 'Stonefield Park',
                description: 'A bright two-bedroom home near the river.',
                price: 150,
                minStay: 2,
                visibility: 'published',
                icsUrl: 'https://www.airbnb.co.uk/calendar/ical/123.ics?s=e2e-secret-token',
            },
        });
        await prisma.listing.create({
            data: {
                ...base,
                title: 'High Town Road',
                description: 'Long-term resident in place.',
                price: 120,
                visibility: 'hidden',
            },
        });

        await prisma.listingGuestInfo.create({
            data: {
                listingId: stonefield.id,
                address: '1 Test Street, Maidenhead, SL6 1AA',
                checkInTime: '15:00',
                checkOutTime: '10:00',
                houseRules: 'No pets\nQuiet hours 23:00 to 07:00',
                wifiName: 'TestWiFi',
                wifiPassword: 'test-wifi-pass',
            },
        });

        await prisma.user.create({
            data: {
                name: CLEANER.name,
                email: CLEANER.email,
                hashedPassword: await bcrypt.hash(CLEANER.password, 4),
                emailVerified: new Date(),
                role: 'cleaner',
                cleanerListingIds: [stonefield.id],
            },
        });

        return { stonefieldId: stonefield.id };
    } finally {
        await prisma.$disconnect();
    }
}
