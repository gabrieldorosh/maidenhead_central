'use client';

import axios from 'axios';
import { useState } from 'react';
import { toast } from 'react-hot-toast';

import { HIDE_REASONS, HideReason, HostReview, isHideReason } from '@/app/libs/reviews';
import Stars from './Stars';

const link = 'min-h-[44px] rounded-lg px-3 text-sm font-semibold hover:bg-band disabled:opacity-50';

// One home's reviews. There's no plain delete: taking one down needs a reason.
const ReviewsManager: React.FC<{ listingId: string; reviews: HostReview[] }> = ({ listingId, reviews: initial }) => {
    const [reviews, setReviews] = useState(initial);
    const [choosing, setChoosing] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const save = async (id: string, hiddenReason: HideReason | null) => {
        setSaving(true);
        try {
            await axios.patch(`/api/reviews/${id}`, { hiddenReason });
            setReviews((current) => current.map((r) => (r.id === id ? { ...r, hiddenReason } : r)));
            setChoosing(null);
            toast.success(hiddenReason ? 'Review taken down' : 'Review is showing again');
        } catch (error) {
            const message = axios.isAxiosError(error) ? error.response?.data?.error : null;
            toast.error(message || "Couldn't save that. Try again.");
        } finally {
            setSaving(false);
        }
    };

    if (reviews.length === 0) return <p className="mt-4 rounded-xl bg-band px-4 py-3 text-sm text-slate-600">No reviews yet.</p>;

    return (
        <ul className="mt-4 divide-y divide-line rounded-xl border border-line" aria-label="Reviews">
            {reviews.map((review) => (
                <li key={review.id} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                        <div className={`min-w-0 ${review.hiddenReason ? 'opacity-60' : ''}`}>
                            <p className="font-semibold text-ink">{review.name}, {review.stayed}</p>
                            <Stars rating={review.rating} />
                        </div>
                        {review.hiddenReason ? (
                            <button type="button" disabled={saving} onClick={() => save(review.id, null)} className={`-mr-3 shrink-0 text-primary ${link}`}>Show again</button>
                        ) : choosing !== review.id && (
                            <button type="button" disabled={saving} onClick={() => setChoosing(review.id)} aria-label={`Take down the review from ${review.name}`} className={`-mr-3 shrink-0 text-red-700 ${link}`}>Take down</button>
                        )}
                    </div>
                    <p className={`mt-1 whitespace-pre-line break-words text-sm text-slate-700 ${review.hiddenReason ? 'opacity-60' : ''}`}>{review.text}</p>
                    {isHideReason(review.hiddenReason) && <p className="mt-2 text-sm font-semibold text-slate-600">Taken down: {HIDE_REASONS[review.hiddenReason].toLowerCase()}</p>}
                    {choosing === review.id && (
                        <fieldset disabled={saving} className="mt-3 border-t border-line pt-3" id={`take-down-${listingId}`}>
                            <legend className="float-left w-full text-sm font-semibold text-ink">Why take it down? A low score isn&apos;t a reason.</legend>
                            <div className="clear-both -mx-3 flex flex-wrap gap-x-1">
                                {(Object.keys(HIDE_REASONS) as HideReason[]).map((reason) => (
                                    <button key={reason} type="button" onClick={() => save(review.id, reason)} className={`text-primary ${link}`}>{HIDE_REASONS[reason]}</button>
                                ))}
                                <button type="button" onClick={() => setChoosing(null)} className={`text-slate-600 ${link}`}>Cancel</button>
                            </div>
                        </fieldset>
                    )}
                </li>
            ))}
        </ul>
    );
};

export default ReviewsManager;
