import { describe, expect, it } from 'vitest';
import { DEFAULT_HOST_BIO, listingHost } from './host';

describe('listingHost', () => {
    const user = { name: 'Gmail account', image: 'https://a/u.jpg' };
    it('uses the host details set on the listing', () => {
        expect(listingHost({ hostName: 'Dad', hostImage: 'https://a/d.jpg', hostBio: 'Hi', user }))
            .toEqual({ name: 'Dad', image: 'https://a/d.jpg', bio: 'Hi' });
    });
    it('falls back to the account and the default line', () => {
        expect(listingHost({ hostName: ' ', hostImage: null, hostBio: null, user }))
            .toEqual({ name: 'Gmail account', image: 'https://a/u.jpg', bio: DEFAULT_HOST_BIO });
    });
});
