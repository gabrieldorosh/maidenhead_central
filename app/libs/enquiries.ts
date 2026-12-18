// Contact form checks, shared by the form and the API

export const ENQUIRY_LIMITS = { name: 100, email: 200, phone: 40, message: 4000 } as const;
export const MAX_ENQUIRIES_PER_EMAIL_PER_DAY = 3;
export const MAX_ENQUIRIES_PER_HOUR = 30;

export type EnquiryInput = { name: string; email: string; phone: string | null; message: string; listingId: string | null };

const str = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

export function validateEnquiry(body: unknown): { ok: true; value: EnquiryInput } | { ok: false; error: string } {
    const b = (body ?? {}) as Record<string, unknown>;
    const name = str(b.name);
    const email = str(b.email).toLowerCase();
    const phone = str(b.phone);
    const message = str(b.message);
    const listingId = str(b.listingId);

    if (!name || name.length > ENQUIRY_LIMITS.name) return { ok: false, error: 'Enter your name' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > ENQUIRY_LIMITS.email) {
        return { ok: false, error: 'Enter a valid email address so we can reply' };
    }
    if (phone.length > ENQUIRY_LIMITS.phone || (phone && !/^[+\d][\d\s()-]{5,}$/.test(phone))) {
        return { ok: false, error: 'Enter a valid phone number, or leave it blank' };
    }
    if (message.length < 5) return { ok: false, error: 'Write your message' };
    if (message.length > ENQUIRY_LIMITS.message) return { ok: false, error: `Keep your message under ${ENQUIRY_LIMITS.message} characters` };

    return {
        ok: true,
        value: { name, email, phone: phone || null, message, listingId: /^[a-f0-9]{24}$/i.test(listingId) ? listingId : null },
    };
}
