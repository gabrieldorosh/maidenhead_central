// Which version of the booking terms and house rules a guest accepted when
// requesting (#80). Bump this whenever /terms changes materially, so each
// booking records the version the guest actually saw.
export const TERMS_VERSION = '2026-12-18'; // cancellation policy added

export function hasAcceptedTerms(value: unknown): boolean {
    return value === true;
}
