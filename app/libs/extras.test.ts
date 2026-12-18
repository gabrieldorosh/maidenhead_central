import { describe, expect, it } from 'vitest';

import { chooseExtras, extraPriceLabel, validateExtras } from './extras';

const cot = { id: 'cot', name: 'Cot', price: 15, per: 'stay' as const };
const room = { id: 'room', name: 'Extra room', price: 40, per: 'night' as const };

describe('chooseExtras', () => {
    it('prices ticked extras for the stay', () => {
        expect(chooseExtras([cot, room], ['room', 'cot'], 3)).toEqual([
            { ...cot, amount: 15 },
            { ...room, amount: 120 },
        ]);
    });

    it('ignores unknown or bad ids', () => {
        expect(chooseExtras([cot], ['nope', 5], 2)).toEqual([]);
        expect(chooseExtras([cot], 'cot', 2)).toEqual([]);
        expect(chooseExtras(null, ['cot'], 2)).toEqual([]);
    });
});

describe('extraPriceLabel', () => {
    it('says per stay or a night', () => {
        const f = (n: number) => `£${n}`;
        expect(extraPriceLabel(cot, f)).toBe('£15 per stay');
        expect(extraPriceLabel(room, f)).toBe('£40 / night');
    });
});

describe('validateExtras', () => {
    it('tidies a valid list', () => {
        expect(validateExtras([{ name: ' High chair ', price: '0', per: 'stay' }, { id: 'room', name: 'Extra room', price: 40, per: 'night' }], () => 'new')).toEqual({
            ok: true,
            extras: [
                { id: 'new', name: 'High chair', price: 0, per: 'stay' },
                { id: 'room', name: 'Extra room', price: 40, per: 'night' },
            ],
        });
    });

    it('refuses bad input', () => {
        for (const bad of [[{ name: '', price: 1 }], [{ name: 'A', price: '-1' }], [{ name: 'A', price: 'x' }], 'x', Array.from({ length: 11 }, () => ({ name: 'A', price: 1 }))]) {
            expect(validateExtras(bad, () => 'id').ok).toBe(false);
        }
    });
});
