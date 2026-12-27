import { describe, expect, it } from 'vitest';

import { hasDemoPassword, isOpenPath } from './demoPassword';

const basic = (value: string) => `Basic ${btoa(value)}`;

describe('hasDemoPassword', () => {
    it('accepts the password with any user name', () => {
        expect(hasDemoPassword(basic('anyone:open-sesame'), 'open-sesame')).toBe(true);
        expect(hasDemoPassword(basic(':open-sesame'), 'open-sesame')).toBe(true);
    });

    it('refuses a wrong, missing or malformed password', () => {
        expect(hasDemoPassword(basic('a:wrong'), 'open-sesame')).toBe(false);
        expect(hasDemoPassword(null, 'open-sesame')).toBe(false);
        expect(hasDemoPassword('Bearer open-sesame', 'open-sesame')).toBe(false);
        expect(hasDemoPassword('Basic %%%', 'open-sesame')).toBe(false);
    });
});

describe('isOpenPath', () => {
    it('lets scheduled jobs through and nothing else', () => {
        expect(isOpenPath('/api/cron/check-in')).toBe(true);
        expect(isOpenPath('/api/calendar/cron')).toBe(true);
        expect(isOpenPath('/api/demo/reset')).toBe(true);
        expect(isOpenPath('/api/pay/some-token/sumup')).toBe(true);
        expect(isOpenPath('/api/pay/some-token/checkout')).toBe(false);
        expect(isOpenPath('/pay/some-token')).toBe(false);
        expect(isOpenPath('/')).toBe(false);
        expect(isOpenPath('/api/booking-request')).toBe(false);
        expect(isOpenPath('/demo/emails')).toBe(false);
    });
});
