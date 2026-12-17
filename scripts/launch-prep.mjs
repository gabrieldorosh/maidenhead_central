#!/usr/bin/env node
// One-off launch clean-up for the production database.
//
//   npm run launch-prep                     dry run: shows what would change, changes nothing
//   npm run launch-prep -- --apply          deletes the test listings and hides High Town Road
//   npm run launch-prep -- --apply --archive-edith-road
//                                           also archives Edith Road (only once the sale completes)
//
// Uses DATABASE_URL (Prisma also reads it from .env). The target host is printed first:
// check it before using --apply. It also reports (never changes) accounts whose
// emails differ only by case. See docs/launch-prep.md.

import { PrismaClient } from '@prisma/client';

// Test listings created during development (exact titles)
const TEST_LISTING_TITLES = ['Luxury Penthouse Prague', 'DADA'];
// The real properties, by id: their titles on the site are descriptions
// ("3 large doubles, ..."), not the property names
const HIDE = { name: 'High Town Road', id: '67670d6dbb29f3bad8b4e856' };
const ARCHIVE = { name: 'Edith Road', id: '6766c2f0578a4d1595f78468' };
const KEEP_PUBLISHED = { name: 'Stonefield Park', id: '6767152367163c0d2200739c' };

const args = new Set(process.argv.slice(2));
const known = new Set(['--apply', '--archive-edith-road', '--force']);
for (const arg of args) {
    if (!known.has(arg)) {
        console.error(`Unknown option ${arg}. Options: --apply, --archive-edith-road, --force`);
        process.exit(2);
    }
}
const APPLY = args.has('--apply');
const ARCHIVE_EDITH = args.has('--archive-edith-road');
const FORCE = args.has('--force');

function describeTarget(url) {
    if (!url) return '(DATABASE_URL not set in the environment; Prisma will use .env)';
    try {
        const u = new URL(url);
        // Never print the username or password
        return `${u.protocol}//${u.host}${u.pathname}`;
    } catch {
        return '(unparseable DATABASE_URL)';
    }
}

const visibilityOf = (listing) =>
    ['published', 'hidden', 'archived'].includes(listing.visibility) ? listing.visibility : 'published';

const prisma = new PrismaClient();
const problems = [];
const actions = [];

async function findOne(title) {
    const matches = await prisma.listing.findMany({
        where: { title },
        select: { id: true, title: true, visibility: true },
    });
    if (matches.length > 1) {
        problems.push(`${matches.length} listings are called "${title}". Not touching any of them; sort it out on the Manage page.`);
        return null;
    }
    return matches[0] ?? null;
}

async function findById({ name, id }) {
    const listing = await prisma.listing.findUnique({
        where: { id },
        select: { id: true, title: true, visibility: true },
    });
    if (!listing) problems.push(`${name} (${id}) not found. Check the id in the listing's web address.`);
    return listing;
}

const label = (property, listing) => `${property.name} (${listing.id}, "${listing.title}")`;

// Read-only: accounts whose emails differ only by letter case. Before the sign-up
// fix, a look-alike (HOST@x vs host@x) could match ADMIN_EMAILS and get admin.
async function reportAccounts() {
    const users = await prisma.user.findMany({
        select: { id: true, email: true, name: true, createdAt: true, hashedPassword: true, emailVerified: true, role: true },
        orderBy: { createdAt: 'asc' },
    });
    const admins = (process.env.ADMIN_EMAILS || '')
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);

    const byEmail = new Map();
    for (const user of users) {
        if (!user.email) continue;
        const key = user.email.toLowerCase();
        byEmail.set(key, [...(byEmail.get(key) || []), user]);
    }

    console.log('\nAccount check (read-only, never changed by this script):');
    if (!admins.length) {
        console.log('  ADMIN_EMAILS is not set here, so admin addresses can\'t be checked. Set it as in Vercel to include them.');
    }
    let found = false;
    for (const [key, group] of byEmail) {
        if (group.length < 2) continue;
        found = true;
        const flag = admins.includes(key) ? ' (ADMIN_EMAILS address: an extra account here gets admin)' : '';
        console.log(`  ! ${group.length} accounts share ${key}${flag}:`);
        for (const u of group) {
            const login = u.hashedPassword ? 'password' : 'Google/GitHub';
            console.log(`      ${u.id}  "${u.email}"  ${u.name || ''}  created ${u.createdAt.toISOString().slice(0, 10)}  (${login})`);
        }
    }
    if (!found) console.log('  No accounts share an email (ignoring case).');
    for (const admin of admins) {
        const group = byEmail.get(admin);
        if (!group) {
            console.log(`  ! ${admin} is in ADMIN_EMAILS but has no account yet. Sign up with it (or sign in with Google using it) to get admin.`);
            continue;
        }
        for (const u of group) {
            const login = u.hashedPassword ? 'password' : 'Google/GitHub';
            const status = u.emailVerified
                ? 'verified, so admin works'
                : 'NOT verified, so no admin yet: sign in once and click the emailed link (Google sign-in verifies it automatically)';
            console.log(`  ${admin} (${login}): ${status}`);
        }
    }
    const staff = users.filter((u) => u.role === 'admin' || u.role === 'cleaner');
    for (const u of staff) {
        if (!u.emailVerified) console.log(`  ! ${u.email} has role ${u.role} but hasn't verified their email, so the role does nothing yet.`);
    }
    if (found) {
        console.log('  Keep the real account (usually the oldest) and delete the others in Atlas (User collection) after checking with their owner.');
    }
}

async function main() {
    console.log(`Database: ${describeTarget(process.env.DATABASE_URL)}`);
    console.log(APPLY ? 'Mode: APPLY (changes will be made)\n' : 'Mode: dry run (nothing will change; add --apply to make changes)\n');

    const now = new Date();

    // 1. Test listings to delete
    for (const title of TEST_LISTING_TITLES) {
        const listing = await findOne(title);
        if (!listing) {
            if (!problems.some((p) => p.includes(`"${title}"`))) console.log(`- "${title}": not found (already deleted?)`);
            continue;
        }
        const [reservations, upcomingPaid, requests, guestInfo] = await Promise.all([
            prisma.reservation.count({ where: { listingId: listing.id } }),
            // Real-looking future bookings: a website booking with a price, not an imported calendar block
            prisma.reservation.count({ where: { listingId: listing.id, totalPrice: { gt: 0 }, endDate: { gt: now } } }),
            prisma.bookingRequest.count({ where: { listingId: listing.id } }),
            prisma.listingGuestInfo.count({ where: { listingId: listing.id } }),
        ]);
        console.log(`- "${title}" (${listing.id}): delete, with ${reservations} reservation(s), ${requests} booking request(s), ${guestInfo} guest-info record(s)`);
        if (upcomingPaid > 0 && !FORCE) {
            problems.push(`"${title}" has ${upcomingPaid} upcoming paid reservation(s). Check they're test data, then re-run with --force.`);
            continue;
        }
        actions.push({ kind: 'delete', listing });
    }

    // 2. High Town Road: hidden
    const hide = await findById(HIDE);
    if (hide && visibilityOf(hide) !== 'published') {
        console.log(`- ${label(HIDE, hide)}: already ${visibilityOf(hide)}, nothing to do`);
    } else if (hide) {
        console.log(`- ${label(HIDE, hide)}: published -> hidden`);
        actions.push({ kind: 'visibility', listing: hide, to: 'hidden' });
    }

    // 3. Edith Road: archived, only when asked (after the sale)
    const edith = await findById(ARCHIVE);
    if (edith && !ARCHIVE_EDITH) {
        console.log(`- ${label(ARCHIVE, edith)}: currently ${visibilityOf(edith)}. Left alone; add --archive-edith-road once the sale completes`);
    } else if (edith && visibilityOf(edith) === 'archived') {
        console.log(`- ${label(ARCHIVE, edith)}: already archived, nothing to do`);
    } else if (edith) {
        const upcoming = await prisma.reservation.count({ where: { listingId: edith.id, endDate: { gt: now } } });
        console.log(`- ${label(ARCHIVE, edith)}: ${visibilityOf(edith)} -> archived${upcoming ? ` (note: ${upcoming} upcoming reservation(s) are kept)` : ''}`);
        actions.push({ kind: 'visibility', listing: edith, to: 'archived' });
    }

    // 4. Stonefield Park: never changed, just checked
    const stonefield = await findById(KEEP_PUBLISHED);
    if (stonefield) {
        const state = visibilityOf(stonefield);
        console.log(`- ${label(KEEP_PUBLISHED, stonefield)}: ${state}, left alone${state === 'published' ? '' : ' (note: guests can\'t book it until it\'s published on the Manage page)'}`);
    }

    await reportAccounts();

    if (problems.length) {
        console.log('\nStopped, nothing was changed:');
        for (const p of problems) console.log(`  * ${p}`);
        process.exitCode = 1;
        return;
    }
    if (!actions.length) {
        console.log('\nNothing to do.');
        return;
    }
    if (!APPLY) {
        console.log(`\nDry run: ${actions.length} change(s) listed above. Re-run with --apply to make them.`);
        return;
    }

    for (const action of actions) {
        const { id, title } = action.listing;
        if (action.kind === 'visibility') {
            await prisma.listing.update({ where: { id }, data: { visibility: action.to } });
            console.log(`Set "${title}" (${id}) to ${action.to}.`);
            continue;
        }
        // Delete the listing and everything that points at it, all or nothing
        await prisma.$transaction(async (tx) => {
            await tx.bookingRequest.deleteMany({ where: { listingId: id } });
            await tx.reservation.deleteMany({ where: { listingId: id } });
            await tx.listingGuestInfo.deleteMany({ where: { listingId: id } });
            const users = await tx.user.findMany({
                where: { OR: [{ favouriteIds: { has: id } }, { cleanerListingIds: { has: id } }] },
                select: { id: true, favouriteIds: true, cleanerListingIds: true },
            });
            for (const user of users) {
                await tx.user.update({
                    where: { id: user.id },
                    data: {
                        favouriteIds: { set: user.favouriteIds.filter((x) => x !== id) },
                        cleanerListingIds: { set: user.cleanerListingIds.filter((x) => x !== id) },
                    },
                });
            }
            await tx.listing.delete({ where: { id } });
        });
        console.log(`Deleted "${title}".`);
    }
    console.log('\nDone.');
}

main()
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
