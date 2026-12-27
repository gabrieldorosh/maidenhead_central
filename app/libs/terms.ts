// Which version of the booking terms and house rules a guest accepted when
// requesting (#80). Bump this whenever /terms changes materially, so each
// booking records the version the guest actually saw.
export const TERMS_VERSION = '2026-12-18b'; // finalised: business details, charges, payment deadline

// With card payments on, /terms and /privacy also cover paying through SumUp
export const CARD_TERMS_VERSION = '2026-12-27-card';
export const CARD_TERMS_UPDATED = '27 December 2026';

export const currentTermsVersion = (cardPayments: boolean): string => (cardPayments ? CARD_TERMS_VERSION : TERMS_VERSION);

export function hasAcceptedTerms(value: unknown): boolean {
    return value === true;
}
