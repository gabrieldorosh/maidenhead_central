import { plural } from '@/app/libs/plural';

// Guest reviews: the checks and wording shared by the form, the API and the
// pages. Every review goes up as written, good or bad. UK law bans showing only
// the good ones, so a host can take one down only for the reasons below.

export const REVIEW_LIMITS = { name: 40, text: 2000, minText: 10 } as const;

export const HIDE_REASONS = {
    private: 'It has private details in it',
    abusive: "It's abusive or offensive",
    fake: "It isn't about a stay here",
} as const;
export type HideReason = keyof typeof HIDE_REASONS;

export const isHideReason = (value: unknown): value is HideReason =>
    typeof value === 'string' && Object.hasOwn(HIDE_REASONS, value);

/** What visitors see. Never the booking, the email or the full name. */
export interface PublicReview {
    id: string;
    name: string;
    rating: number;
    text: string;
    stayed: string; // e.g. "March 2027"
}

export interface HostReview extends PublicReview {
    hiddenReason: string | null;
}

export const firstName = (fullName: string): string => fullName.trim().split(/\s+/)[0]?.slice(0, REVIEW_LIMITS.name) ?? '';

export const stayMonth = (date: Date): string =>
    new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(date);

const str = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

export function validateReview(body: unknown): { ok: true; value: { name: string; rating: number; text: string } } | { ok: false; error: string } {
    const b = (body ?? {}) as Record<string, unknown>;
    const name = str(b.name);
    const text = str(b.text);
    const rating = b.rating;

    if (typeof rating !== 'number' || !Number.isInteger(rating) || rating < 1 || rating > 5) return { ok: false, error: 'Choose how many stars' };
    if (text.length < REVIEW_LIMITS.minText) return { ok: false, error: 'Write a sentence or two about your stay' };
    if (text.length > REVIEW_LIMITS.text) return { ok: false, error: `Keep your review under ${REVIEW_LIMITS.text} characters` };
    if (!name) return { ok: false, error: 'Enter a name to show with your review' };
    if (name.length > REVIEW_LIMITS.name) return { ok: false, error: `Keep the name under ${REVIEW_LIMITS.name} characters` };
    return { ok: true, value: { name, rating, text } };
}

/** "4.7" from every review shown, or null with none. */
export function averageRating(reviews: { rating: number }[]): string | null {
    if (reviews.length === 0) return null;
    return (reviews.reduce((sum, { rating }) => sum + rating, 0) / reviews.length).toFixed(1);
}

export const reviewCount = (count: number): string => `${plural(count, 'review')}`;
