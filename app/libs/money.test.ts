import { describe, expect, it } from 'vitest';

import { formatPounds, parseMoney, roundMoney } from './money';

describe('money', () => {
    it('rounds to pence', () => {
        expect(roundMoney(0.1 + 0.2)).toBe(0.3);
        expect(roundMoney(22.5)).toBe(22.5);
        expect(roundMoney(1.005)).toBe(1.01);
    });

    it('shows pence only when there are some', () => {
        expect(formatPounds(150)).toBe('£150');
        expect(formatPounds(493.2)).toBe('£493.20');
        expect(formatPounds(1426.61)).toBe('£1,426.61');
        expect(formatPounds(0)).toBe('£0');
    });

    it('reads typed prices', () => {
        expect(parseMoney('493.20')).toBe(493.2);
        expect(parseMoney(493.2)).toBe(493.2);
        expect(parseMoney('£1,200')).toBe(1200);
        expect(parseMoney('150')).toBe(150);
    });

    it('rejects anything else', () => {
        for (const bad of ['', '-5', '1.234', 'abc', null, undefined, NaN, -1, {}]) {
            expect(parseMoney(bad)).toBeNull();
        }
    });
});

describe('roundMoney, to the penny', () => {
    it('matches whole-pence arithmetic for every price up to £2,000 at 5% and 50%', () => {
        const wrong: string[] = [];
        for (let pence = 1; pence <= 200_000; pence++) {
            for (const percent of [5, 50]) {
                const exact = Math.floor((pence * percent + 50) / 100);
                if (Math.round(roundMoney(((pence / 100) * percent) / 100) * 100) !== exact) wrong.push(`${pence}p at ${percent}%`);
            }
        }
        expect(wrong).toEqual([]);
    });
});
