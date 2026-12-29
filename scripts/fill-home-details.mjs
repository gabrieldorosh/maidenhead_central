#!/usr/bin/env node
// Fills in each home's rooms, access, house rules, charges, pets, alarms and new description from
// scripts/home-details.json, so nobody has to type them on the Manage page.
//
//   npm run fill-home-details               dry run: shows what would change, changes nothing
//   npm run fill-home-details -- --apply    makes the changes
//
// Never overwrites something the host has written. The old descriptions and house
// rules are only replaced while they still have their old wording, and are printed
// first. Safe to run again. Uses DATABASE_URL (Prisma also reads it from .env): check the host
// it prints first.

import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';

const APPLY = process.argv.includes('--apply');
const HOMES = {
    'stonefield-park': '6767152367163c0d2200739c',
    'high-town-road': '67670d6dbb29f3bad8b4e856',
    'edith-road': '6766c2f0578a4d1595f78468',
};
// The notes the descriptions started as. Once one is rewritten, it's left alone.
const OLD_DESCRIPTION = /^(4 Bed 3 Bathroom Detached|3 large doubles, private parking|6-7 Bedroom, 260sqm)/;
const ALARMS = ['smoke-alarm', 'carbon-monoxide-alarm'];
const details = JSON.parse(readFileSync(new URL('./home-details.json', import.meta.url), 'utf8'));
const prisma = new PrismaClient();

const isEmpty = (value) => value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0);
const show = (value) => (typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value)).replace(/^/gm, '      ');

// The fields to write: only ones that are empty now
const fill = (current, next) => Object.fromEntries(Object.entries(next).filter(([key, value]) => !isEmpty(value) && isEmpty(current?.[key])));

// Lines that aren't in the rules as they were on 29 December 2026. Edith Road's line
// about bedroom 3 may have been reworded; the list of rooms takes its place.
function changedRules(current, old) {
    const known = new Set(old.split('\n').map((line) => line.trim()));
    return (current ?? '').split('\n').map((line) => line.trim())
        .filter((line) => line && !known.has(line) && !/^Bedroom 3 is /.test(line));
}

function report(changes, current) {
    for (const [key, value] of Object.entries(changes)) {
        console.log(`   ${key}`);
        if (!isEmpty(current?.[key])) console.log(`    was:\n${show(current[key])}`);
        console.log(`    new:\n${show(value)}`);
    }
}

try {
    const [{ host } = {}] = [process.env.DATABASE_URL].filter(Boolean).map((url) => new URL(url));
    console.log(`Database: ${host ?? 'from .env'}\n${APPLY ? 'Making changes' : 'Dry run: nothing will change'}\n`);
    for (const [slug, id] of Object.entries(HOMES)) {
        const home = details[slug];
        const listing = await prisma.listing.findUnique({ where: { id }, include: { guestInfo: true } });
        if (!home || !listing) {
            console.log(`${slug}: ${home ? 'not found in this database' : 'nothing to fill in'}\n`);
            continue;
        }
        const { rooms, madeUpBeds, accessNotes, houseRules, charges, petsAllowed, roomCount, bathroomCount } = home;
        const listingChanges = fill(listing, { rooms, madeUpBeds, accessNotes });
        // The counts leave out rooms that cost extra, so they go in with the list of rooms
        if (listingChanges.rooms) {
            if (roomCount && roomCount !== listing.roomCount) listingChanges.roomCount = roomCount;
            if (bathroomCount && bathroomCount !== listing.bathroomCount) listingChanges.bathroomCount = bathroomCount;
        }
        if (home.description && OLD_DESCRIPTION.test(listing.description.trim())) listingChanges.description = home.description;
        const missing = ALARMS.filter((key) => !listing.amenities.includes(key));
        if (missing.length) listingChanges.amenities = [...listing.amenities, ...missing];

        const info = listing.guestInfo;
        const infoChanges = fill(info, { petsAllowed });
        // The grouped rules replace the old ones, together with their charges, so
        // nothing is listed twice. Not if the host has changed them since.
        const changed = changedRules(info?.houseRules, home.oldHouseRules);
        if (isEmpty(info?.charges) && changed.length === 0) Object.assign(infoChanges, { houseRules, charges });

        console.log(`${listing.title}`);
        if (Object.keys(listingChanges).length + Object.keys(infoChanges).length === 0) console.log('   Already filled in');
        report(listingChanges, listing);
        report(infoChanges, info);
        if (isEmpty(info?.charges) && changed.length) {
            console.log(`   House rules and charges left alone, because these lines have changed:\n${show(changed.join('\n'))}`);
        }
        console.log('');
        if (!APPLY) continue;
        if (Object.keys(listingChanges).length) await prisma.listing.update({ where: { id }, data: listingChanges });
        if (Object.keys(infoChanges).length) {
            await prisma.listingGuestInfo.upsert({ where: { listingId: id }, create: { listingId: id, ...infoChanges }, update: infoChanges });
        }
    }
    console.log(APPLY ? 'Done.' : 'Run again with --apply to make these changes.');
} finally {
    await prisma.$disconnect();
}
