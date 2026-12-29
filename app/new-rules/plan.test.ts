import { describe, expect, it } from 'vitest';

import { HOMES, planHome } from './plan';

const [stonefield, highTown, edith] = HOMES.map(({ add }) => add);
const leave = '## Before you leave\nPlease empty the bins.';

describe('planHome', () => {
    it('adds only the new lines, each in its place', () => {
        const { listing, info } = planHome({
            accessNotes: 'You enter through the door at the back of the house.\nThere is no bedroom on the ground floor.',
            guestInfo: { houseRules: `## In the house\nNo smoking inside.\n${leave}`, charges: [{ item: 'Early check-in', cost: '£20 an hour' }] },
        }, highTown);
        expect(listing.accessNotes?.split('\n')).toEqual([
            'You enter through the door at the back of the house.', highTown.access!.line, 'There is no bedroom on the ground floor.',
        ]);
        expect(info.houseRules).toBe(`## In the house\nNo smoking inside.\n## Noise\n${highTown.rules[0].line}\n${leave}`);
        expect(info.charges).toEqual([{ item: 'Early check-in', cost: '£20 an hour' }, ...highTown.charges]);
    });

    it('puts a rule at the end of a heading that is there already', () => {
        const { info } = planHome({ accessNotes: null, guestInfo: { houseRules: `## In the house\nNo smoking.\n${leave}`, charges: [] } }, stonefield);
        expect(info).toEqual({ houseRules: `## In the house\nNo smoking.\nNo BBQs and no loud parties.\n${leave}` });
    });

    it('works with no rules saved, and has nothing to do the second time', () => {
        for (const add of [stonefield, highTown, edith]) {
            const { listing, info } = planHome({ accessNotes: null, guestInfo: null }, add);
            const after = { accessNotes: listing.accessNotes ?? null, guestInfo: { houseRules: info.houseRules ?? null, charges: info.charges ?? [] } };
            expect(planHome(after, add)).toEqual({ listing: {}, info: {}, summary: [] });
        }
    });
});
