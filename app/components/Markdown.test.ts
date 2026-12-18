import { describe, expect, it } from 'vitest';

import { keepLineBreaks, stripMarkdown } from './Markdown';

describe('property description Markdown', () => {
    it('keeps single line breaks from older plain-text descriptions', () => {
        expect(keepLineBreaks('Line one\nLine two\n\nNew paragraph')).toBe('Line one  \nLine two\n\nNew paragraph');
    });
    it('strips formatting for meta descriptions', () => {
        expect(stripMarkdown('## Welcome\n**Bright** home with [garden](https://x.test).\n- Wi-Fi\n- Parking')).toBe('Welcome Bright home with garden. Wi-Fi Parking');
    });
});
