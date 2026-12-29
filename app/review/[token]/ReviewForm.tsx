'use client';

import axios from 'axios';
import { useState } from 'react';
import { IoStar } from 'react-icons/io5';

import Button from '@/app/components/Button';
import { REVIEW_LIMITS, validateReview } from '@/app/libs/reviews';
import { errorMessage } from '@/app/libs/errorMessage';
import { plural } from '@/app/libs/plural';

const field = 'w-full rounded-xl border border-field bg-white px-4 py-3 text-base text-ink outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/20';

const ReviewForm: React.FC<{ token: string; defaultName: string }> = ({ token, defaultName }) => {
    const [rating, setRating] = useState(0);
    const [text, setText] = useState('');
    const [name, setName] = useState(defaultName);
    const [sending, setSending] = useState(false);
    const [sent, setSent] = useState(false);
    const [error, setError] = useState('');

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        const checked = validateReview({ rating, text, name });
        if (!checked.ok) return setError(checked.error);
        setSending(true);
        setError('');
        try {
            await axios.post('/api/reviews', { token, ...checked.value });
            setSent(true);
        } catch (err) {
            setError(errorMessage(err, "We couldn't send your review. Please try again."));
        } finally {
            setSending(false);
        }
    };

    if (sent) {
        return <p role="status" className="mt-6 rounded-2xl bg-band p-5 font-bold text-ink">Thank you. Your review is on our website now.</p>;
    }

    return (
        <form onSubmit={submit} noValidate aria-label="Your review" className="mt-6 flex flex-col gap-5">
            <fieldset disabled={sending}>
                <legend className="mb-1 text-sm font-semibold text-ink">Your rating</legend>
                <div className="-ml-1.5 flex">
                    {[1, 2, 3, 4, 5].map((n) => (
                        <label key={n} className="press cursor-pointer rounded-lg p-1.5 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-primary">
                            <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" />
                            <span className="sr-only">{plural(n, 'star')}</span>
                            <IoStar size={34} aria-hidden="true" className={`transition-colors ${n <= rating ? 'text-gold' : 'text-slate-300'}`} />
                        </label>
                    ))}
                </div>
            </fieldset>
            <div>
                <label htmlFor="review-text" className="mb-1.5 block text-sm font-semibold text-ink">Your review</label>
                <textarea id="review-text" rows={6} maxLength={REVIEW_LIMITS.text} value={text} onChange={(e) => setText(e.target.value)} disabled={sending} className={field} />
            </div>
            <div>
                <label htmlFor="review-name" className="mb-1.5 block text-sm font-semibold text-ink">Name to show</label>
                <input id="review-name" maxLength={REVIEW_LIMITS.name} value={name} onChange={(e) => setName(e.target.value)} disabled={sending} className={field} />
            </div>
            {error && <p role="alert" className="text-sm font-medium text-rose-700">{error}</p>}
            <div>
                <Button type="submit" label={sending ? 'Sending…' : 'Post review'} disabled={sending} />
                <p className="mt-3 text-sm text-slate-600">Anyone can see your review, this name and the month you stayed. Please leave out the address and door code.</p>
            </div>
        </form>
    );
};

export default ReviewForm;
