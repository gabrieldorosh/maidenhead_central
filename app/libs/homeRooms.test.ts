import { describe, expect, it } from 'vitest';

import { bedroomsLabel, sleepsLabel, textLines, validateRooms } from './homeRooms';

const room = { kind: 'bedroom', name: 'Bedroom 1', details: 'King bed', optional: false };

describe('home rooms', () => {
    it('says how many get a made-up bed', () => {
        expect(sleepsLabel(12, 10)).toBe('Sleeps 10, plus 2 on a sofa bed');
        expect(sleepsLabel(12)).toBe('Up to 12 guests');
        expect(sleepsLabel(12, 12)).toBe('Up to 12 guests');
        expect(sleepsLabel(8, 10)).toBe('Up to 8 guests');
    });

    it('counts optional bedrooms separately', () => {
        const rooms = [room, { ...room, optional: true }, { ...room, kind: 'bathroom', optional: true }];
        expect(bedroomsLabel(6, rooms)).toBe('6 bedrooms, plus 1 optional');
        expect(bedroomsLabel(1, [room])).toBe('1 bedroom');
        expect(bedroomsLabel(3, null)).toBe('3 bedrooms');
    });

    it('tidies rooms and refuses bad ones', () => {
        expect(validateRooms([{ kind: 'bedroom', name: ' Bedroom 1 ', details: ' King bed ' }])).toEqual({ ok: true, rooms: [room] });
        expect(validateRooms([{ ...room, name: '' }]).ok).toBe(false);
        expect(validateRooms([{ ...room, kind: 'dungeon' }]).ok).toBe(false);
        expect(validateRooms([{ ...room, details: 'x'.repeat(121) }]).ok).toBe(false);
        expect(validateRooms([null]).ok).toBe(false);
        expect(validateRooms('rooms').ok).toBe(false);
        expect(validateRooms(Array(31).fill(room)).ok).toBe(false);
    });

    it('splits notes into points', () => {
        expect(textLines('- A ramp\n\n  One step  ')).toEqual(['A ramp', 'One step']);
        expect(textLines(null)).toEqual([]);
    });
});
