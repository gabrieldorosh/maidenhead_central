import { describe, expect, it } from 'vitest';

import { niceMax } from './figures';

describe('niceMax', () => {
    it.each([[0, 2], [1, 2], [3, 4], [9, 10], [10, 10], [11, 12], [25, 30], [57, 60], [10700, 12000], [17000, 20000]])('%d fits under %d', (value, top) => {
        expect(niceMax(value)).toBe(top);
    });
});
