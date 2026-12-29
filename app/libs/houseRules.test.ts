import { describe, expect, it } from 'vitest';

import { petsLabel, ruleGroups, validateCharges } from './houseRules';

describe('house rules', () => {
    it('groups rules under their headings', () => {
        expect(ruleGroups('No smoking\n\n## Noise\n- Quiet after 11pm\nNo parties\n## Empty')).toEqual([
            { heading: null, rules: ['No smoking'] },
            { heading: 'Noise', rules: ['Quiet after 11pm', 'No parties'] },
        ]);
        expect(ruleGroups(null)).toEqual([]);
    });

    it('only mentions pets when the host has said', () => {
        expect([petsLabel(false), petsLabel(true), petsLabel(null), petsLabel(undefined)]).toEqual(['No pets', 'Pets are welcome', null, null]);
    });

    it('drops empty charges and refuses half-filled ones', () => {
        expect(validateCharges([{ item: ' Early check-in ', cost: '£20 an hour' }, { item: '', cost: ' ' }]))
            .toEqual({ ok: true, charges: [{ item: 'Early check-in', cost: '£20 an hour' }] });
        expect(validateCharges([{ item: 'Early check-in', cost: '' }]).ok).toBe(false);
        expect(validateCharges([{ item: 'x'.repeat(101), cost: '£1' }]).ok).toBe(false);
        expect(validateCharges(null).ok).toBe(false);
    });
});
