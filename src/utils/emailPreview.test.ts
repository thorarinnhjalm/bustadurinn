import { describe, it, expect } from 'vitest';
import { escapeHtml, fillTemplate, sampleVariables } from './emailPreview';

describe('emailPreview', () => {
    it('fills every occurrence and escapes values like the API', () => {
        const html = '<p>Hæ {name}, {name}!</p><a href="{inviteLink}">x</a>';
        expect(fillTemplate(html, { name: '<b>Anna</b>', inviteLink: 'https://a.is/?a=1&b=2' }))
            .toBe('<p>Hæ &lt;b&gt;Anna&lt;/b&gt;, &lt;b&gt;Anna&lt;/b&gt;!</p><a href="https://a.is/?a=1&amp;b=2">x</a>');
    });

    it('leaves unknown placeholders and $ patterns alone', () => {
        expect(fillTemplate('{a} {b}', { a: '$&' })).toBe('$&amp; {b}');
    });

    it('uses the user name and marks variables it has no sample for', () => {
        const v = sampleVariables(['name', 'couponCode'], 'Þórunn Jónsdóttir');
        expect(v.name).toBe('Þórunn Jónsdóttir');
        expect(v.couponCode).toBe('[couponCode]');
        expect(sampleVariables([], '  ').name).toBe('Prófunarnotandi');
    });

    it('escapes quotes', () => {
        expect(escapeHtml(`"'`)).toBe('&quot;&#039;');
    });
});
