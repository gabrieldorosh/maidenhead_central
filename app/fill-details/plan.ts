import type { HouseCharge } from '../libs/houseRules';
import type { HomeRoom } from '../libs/homeRooms';
import details from './details.json';

export interface HomeDetails {
    description: string;
    rooms: HomeRoom[];
    roomCount: number | null;
    bathroomCount: number | null;
    madeUpBeds: number | null;
    accessNotes: string | null;
    petsAllowed: boolean | null;
    houseRules: string;
    charges: HouseCharge[];
    oldHouseRules: string; // as they were on 29 December 2026
}

interface Current {
    description: string;
    rooms: HomeRoom[];
    roomCount: number;
    bathroomCount: number;
    madeUpBeds: number | null;
    accessNotes: string | null;
    amenities: string[];
    guestInfo: { petsAllowed: boolean | null; houseRules: string | null; charges: HouseCharge[] } | null;
}

type ListingChanges = Partial<Omit<Current, 'guestInfo'>>;
type InfoChanges = Partial<NonNullable<Current['guestInfo']>>;

export const HOMES: { id: string; name: string; path: string; details: HomeDetails }[] = [
    { id: '6767152367163c0d2200739c', name: 'Stonefield Park', path: '/listings/stonefield-park', details: details['stonefield-park'] },
    { id: '67670d6dbb29f3bad8b4e856', name: 'High Town Road', path: '/listings/high-town-road', details: details['high-town-road'] },
    { id: '6766c2f0578a4d1595f78468', name: 'Edith Road', path: '/listings/edith-road', details: details['edith-road'] },
];

const ALARMS = ['smoke-alarm', 'carbon-monoxide-alarm'];
// The notes the descriptions started as. Once one is rewritten, it's left alone.
const OLD_DESCRIPTION = /^#*\s*(4 Bed 3 Bathroom Detached|3 large doubles, private parking|6-7 Bedroom, 260sqm)/;

// Lines the host has added or reworded since the new rules were written. Edith Road's
// line about bedroom 3 may have changed; the list of rooms takes its place.
function changedRules(current: string | null | undefined, old: string): string[] {
    const known = new Set(old.split('\n').map((line) => line.trim()));
    return (current ?? '').split('\n').map((line) => line.trim())
        .filter((line) => line && !known.has(line) && !/^Bedroom 3 is /.test(line));
}

// What to save for one home. Nothing the host has written is replaced, apart from
// the old description and house rules while they still have their old wording.
export function planHome(current: Current, home: HomeDetails) {
    const listing: ListingChanges = {};
    const info: InfoChanges = {};
    const summary: string[] = [];

    if (current.rooms.length === 0 && home.rooms.length > 0) {
        listing.rooms = home.rooms;
        // The counts leave out rooms that cost extra, so they go in with the list
        if (home.roomCount) listing.roomCount = home.roomCount;
        if (home.bathroomCount) listing.bathroomCount = home.bathroomCount;
        const counts = (rooms: number, baths: number) => `${rooms} bedrooms and ${baths} bathroom${baths === 1 ? '' : 's'}`;
        const now = counts(current.roomCount, current.bathroomCount);
        const next = counts(listing.roomCount ?? current.roomCount, listing.bathroomCount ?? current.bathroomCount);
        summary.push(`Beds and bathrooms, room by room${next === now ? '' : `, with ${next} instead of ${now}`}`);
    }
    if (current.madeUpBeds === null && home.madeUpBeds) {
        listing.madeUpBeds = home.madeUpBeds;
        summary.push(`Made-up beds for ${home.madeUpBeds} guests, and a sofa bed for the rest`);
    }
    if (!current.accessNotes && home.accessNotes) {
        listing.accessNotes = home.accessNotes;
        summary.push('Access');
    }
    if (OLD_DESCRIPTION.test(current.description.trim())) {
        listing.description = home.description;
        summary.push('New description, in place of the old one');
    }
    const missing = ALARMS.filter((key) => !current.amenities.includes(key));
    if (missing.length > 0) {
        listing.amenities = [...current.amenities, ...missing];
        summary.push('Smoke and carbon monoxide alarms');
    }

    const before = current.guestInfo;
    if ((before?.petsAllowed ?? null) === null && home.petsAllowed !== null) {
        info.petsAllowed = home.petsAllowed;
        summary.push(home.petsAllowed ? 'Pets are welcome' : 'No pets');
    }
    // The grouped rules and the charges go in together, so nothing is listed twice
    let changed: string[] = [];
    if (!before?.charges.length) {
        changed = changedRules(before?.houseRules, home.oldHouseRules);
        if (changed.length === 0) {
            info.houseRules = home.houseRules;
            info.charges = home.charges;
            summary.push('House rules under headings, with a table of charges, in place of the old list');
        }
    }

    // changedRules: why the house rules are being left alone, if they are
    return { listing, info, summary, changedRules: changed };
}
