import { AxiosError } from 'axios';
import { describe, expect, it } from 'vitest';

import { errorMessage } from './errorMessage';

const refused = (data: unknown) =>
    new AxiosError('Request failed', undefined, undefined, undefined, { data, status: 400 } as never);

describe('errorMessage', () => {
    it("shows the server's reason", () => {
        expect(errorMessage(refused({ error: 'Those dates are taken' }), 'Try again')).toBe('Those dates are taken');
    });

    it('always has something to show', () => {
        expect(errorMessage(refused({}), 'Try again')).toBe('Try again');
        expect(errorMessage(refused(undefined), 'Try again')).toBe('Try again');
        expect(errorMessage(new AxiosError('Network Error'), 'Try again')).toBe('Try again');
        expect(errorMessage(new Error('A bug'), 'Try again')).toBe('Try again');
    });
});
