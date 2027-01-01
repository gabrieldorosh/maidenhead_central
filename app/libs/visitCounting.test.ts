import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { isCountingOff, setCountingOff } from './visitCounting';

describe('turning visit counting off', () => {
    beforeEach(() => {
        const kept = new Map<string, string>();
        vi.stubGlobal('localStorage', {
            getItem: (key: string) => kept.get(key) ?? null,
            setItem: (key: string, value: string) => kept.set(key, value),
            removeItem: (key: string) => kept.delete(key),
        });
    });
    afterEach(() => vi.unstubAllGlobals());

    it('remembers the choice until it is turned on again', () => {
        expect(isCountingOff()).toBe(false);
        expect(setCountingOff(true)).toBe(true);
        expect(isCountingOff()).toBe(true);
        setCountingOff(false);
        expect(isCountingOff()).toBe(false);
    });

    it('says so when the browser blocks storage', () => {
        vi.stubGlobal('localStorage', undefined);
        expect(setCountingOff(true)).toBe(false);
        expect(isCountingOff()).toBe(false);
    });
});
