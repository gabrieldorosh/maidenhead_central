// The WhatsApp button for guests' questions. Admins set the number on the Team
// page: one for all homes, and a different one for a home if they like. With no
// number the button doesn't show.

export interface WhatsAppSettings {
    number: string | null; // for all homes and the contact page
    homes: { listingId: string; number: string }[]; // used instead for these homes
}

export const NO_WHATSAPP: WhatsAppSettings = { number: null, homes: [] };

// WhatsApp links need the full international number, digits only
export function whatsappNumber(raw: string | null | undefined): string | null {
    const typed = (raw ?? '').trim();
    if (!/^[+\d\s().-]+$/.test(typed)) return null;
    const digits = typed
        .replace(/\(0\)/g, '')
        .replace(/\D/g, '')
        .replace(/^00/, '')
        .replace(/^0/, '44'); // a UK number as it's usually written
    // UK numbers have ten digits after the 44, so a missing one can be caught
    const valid = digits.startsWith('44') ? /^44[1-9]\d{9}$/ : /^[1-9]\d{9,14}$/;
    return valid.test(digits) ? digits : null;
}

// The home's own number, else the one for all homes
export function numberForHome(settings: WhatsAppSettings, listingId?: string | null): string | null {
    const own = listingId ? settings.homes.find((home) => home.listingId === listingId)?.number : null;
    return whatsappNumber(own) ?? whatsappNumber(settings.number);
}

export function whatsappLink(settings: WhatsAppSettings, home?: { id: string; title: string } | null): string | null {
    const number = numberForHome(settings, home?.id);
    if (!number) return null;
    const text = home
        ? `Hi, I have a question about ${home.title}`
        : 'Hi, I have a question about staying with you';
    return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

// Whether the button shows anywhere
export const whatsappOn = (settings: WhatsAppSettings): boolean =>
    Boolean(whatsappNumber(settings.number)) || settings.homes.some((home) => whatsappNumber(home.number));

type Result = { ok: true; settings: WhatsAppSettings } | { ok: false; error: string };

// Checks what an admin typed. Empty numbers are left out.
export function validateWhatsApp(input: unknown, listings: { id: string; title: string }[]): Result {
    const body = (input && typeof input === 'object' ? input : {}) as { number?: unknown; homes?: unknown };
    if (!Array.isArray(body.homes)) return { ok: false, error: 'Send a number and a list of homes' };

    const read = (value: unknown, where: string): { number: string | null; error?: string } => {
        if (value === null || value === undefined) return { number: null };
        if (typeof value !== 'string') return { number: null, error: 'The number must be text' };
        const number = value.trim();
        if (!number) return { number: null };
        if (!whatsappNumber(number)) return { number: null, error: `Check the number${where}. It should look like 07700 900123 or +44 7700 900123.` };
        return { number };
    };

    const shared = read(body.number, '');
    if (shared.error) return { ok: false, error: shared.error };

    const homes: WhatsAppSettings['homes'] = [];
    for (const listing of listings) {
        const sent = body.homes.find((home) => home?.listingId === listing.id);
        const own = read(sent?.number, ` for ${listing.title}`);
        if (own.error) return { ok: false, error: own.error };
        if (own.number) homes.push({ listingId: listing.id, number: own.number });
    }
    return { ok: true, settings: { number: shared.number, homes } };
}
