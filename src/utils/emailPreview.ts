/**
 * Client-side copy of how /api/send-email fills a template: every `{key}` is replaced by the
 * HTML-escaped value (split/join, no regex). Used by the admin preview and the "send test" button,
 * so the preview shows exactly what the test email will contain.
 */

export function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

export function fillTemplate(content: string, variables: Record<string, string>): string {
    let result = content;
    for (const [key, value] of Object.entries(variables)) {
        result = result.split(`{${key}}`).join(escapeHtml(value));
    }
    return result;
}

/**
 * Sample values for the variables the templates use. A variable listed on the template but not
 * known here is shown as `[name]`, so a missing value stands out in the preview.
 */
export function sampleVariables(templateVariables: string[] = [], userName?: string | null): Record<string, string> {
    const name = userName?.trim() || 'Prófunarnotandi';
    const expiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        .toLocaleDateString('is-IS', { day: 'numeric', month: 'long', year: 'numeric' });
    const known: Record<string, string> = {
        name,
        houseName: 'Sýnishornsbústaður',
        house_name: 'Sýnishornsbústaður',
        inviteLink: 'https://www.bustadurinn.is/join?test=1',
        expiryDate: expiry,
        title: 'Prufutilkynning',
        message: 'Þetta er dæmi um texta í tilkynningu.',
        actionUrl: 'https://www.bustadurinn.is/dashboard',
    };
    for (const key of templateVariables) {
        if (!(key in known)) known[key] = `[${key}]`;
    }
    return known;
}
