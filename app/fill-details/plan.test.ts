import { describe, expect, it } from 'vitest';

import { validateCharges } from '../libs/houseRules';
import { MAX_ACCESS_NOTES, validateRooms } from '../libs/homeRooms';
import { HOMES, planHome } from './plan';

const edith = HOMES[2].details;
const before = {
    description: '6-7 Bedroom, 260sqm house', rooms: [], roomCount: 7, bathroomCount: 6, madeUpBeds: null,
    accessNotes: null, amenities: ['wifi'],
    guestInfo: { petsAllowed: null, houseRules: edith.oldHouseRules, charges: [] },
};

describe('planHome', () => {
    it('fills in an untouched home, and then has nothing left to do', () => {
        const { listing, info, summary, changedRules } = planHome(before, edith);
        expect(summary[0]).toBe('Beds and bathrooms, room by room, with 6 bedrooms and 4 bathrooms instead of 7 bedrooms and 6 bathrooms');
        expect(listing).toMatchObject({ rooms: edith.rooms, roomCount: 6, bathroomCount: 4, description: edith.description, amenities: ['wifi', 'smoke-alarm', 'carbon-monoxide-alarm'] });
        expect(info).toEqual({ petsAllowed: false, houseRules: edith.houseRules, charges: edith.charges });
        expect(changedRules).toEqual([]);

        const after = { ...before, ...listing, guestInfo: { ...before.guestInfo, ...info } };
        expect(planHome(after, edith)).toEqual({ listing: {}, info: {}, summary: [], changedRules: [] });
    });

    it('replaces the old descriptions, which start with a heading mark', () => {
        const old = ['# 4 Bed 3 Bathroom Detached, Parking x 2 + street\n\nA great home', '# 3 large doubles, private parkingx2, 5 mins 2 train\n\nEnjoy', '# 6-7 Bedroom, 260sqm, 4 x parking + street\n\nBring'];
        HOMES.forEach(({ details }, i) => {
            expect(planHome({ ...before, description: old[i] }, details).listing.description).toBe(details.description);
            expect(planHome({ ...before, description: details.description }, details).listing.description).toBeUndefined();
        });
    });

    it('keeps what the host has written', () => {
        const rooms = [{ kind: 'bedroom', name: 'Bedroom 1', details: '', optional: false }];
        const { listing, info } = planHome({
            ...before, rooms, description: 'Our own words', accessNotes: 'Ring the bell',
            guestInfo: { petsAllowed: true, houseRules: 'Ours', charges: [{ item: 'Cot', cost: '£5' }] },
        }, edith);
        expect(listing).toEqual({ amenities: ['wifi', 'smoke-alarm', 'carbon-monoxide-alarm'] });
        expect(info).toEqual({});
    });

    it('leaves the house rules alone when a line has been added, but not for bedroom 3', () => {
        const plan = (houseRules: string) => planHome({ ...before, guestInfo: { ...before.guestInfo, houseRules } }, edith);
        const added = plan(`${edith.oldHouseRules}\nNo trampolines.`);
        expect(added.changedRules).toEqual(['No trampolines.']);
        expect(added.info).toEqual({ petsAllowed: false });
        expect(plan(edith.oldHouseRules.replace(/^Bedroom 3 is .*$/m, 'Bedroom 3 is extra.')).info.houseRules).toBe(edith.houseRules);
    });

    it('only holds details the Manage page would accept', () => {
        for (const { details } of HOMES) {
            expect(validateRooms(details.rooms)).toMatchObject({ ok: true });
            expect(validateCharges(details.charges)).toEqual({ ok: true, charges: details.charges });
            expect((details.accessNotes ?? '').length).toBeLessThanOrEqual(MAX_ACCESS_NOTES);
            expect(details.houseRules.length).toBeLessThanOrEqual(5000);
        }
    });
});
