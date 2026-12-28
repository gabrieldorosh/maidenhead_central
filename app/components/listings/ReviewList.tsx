'use client';

import Link from 'next/link';
import { useState } from 'react';
import { IoStar } from 'react-icons/io5';

import { PublicReview, averageRating, reviewCount } from '@/app/libs/reviews';
import Stars from '../Stars';

const FIRST = 4;
const LONG = 280;

const Review: React.FC<{ review: PublicReview }> = ({ review }) => {
    const [open, setOpen] = useState(false);
    const long = review.text.length > LONG;
    return (
        <li className="border-t border-line pt-5">
            <div className="flex items-center justify-between gap-4">
                <p>
                    <span className="font-bold text-ink">{review.name}</span>
                    <span className="block text-sm text-slate-600">Stayed in {review.stayed}</span>
                </p>
                <Stars rating={review.rating} />
            </div>
            <p className={`mt-2 whitespace-pre-line break-words leading-relaxed text-slate-700 ${long && !open ? 'line-clamp-5' : ''}`}>{review.text}</p>
            {long && (
                <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-h-[44px] font-semibold text-primary underline">
                    {open ? 'Show less' : 'Read more'}
                </button>
            )}
        </li>
    );
};

// Hidden until there's a review to show
const ReviewList: React.FC<{ reviews: PublicReview[] }> = ({ reviews }) => {
    const [all, setAll] = useState(false);
    if (reviews.length === 0) return null;

    return (
        <section id="reviews" aria-labelledby="guest-reviews-heading" className="scroll-mt-24">
            <h2 id="guest-reviews-heading" className="text-xl font-bold text-ink">Guest reviews</h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-slate-600">
                <IoStar size={18} className="text-gold" aria-hidden="true" />
                <span><span className="font-bold text-ink">{averageRating(reviews)}</span> out of 5 from {reviewCount(reviews.length)}.</span>
                <Link href="/faq#reviews" className="underline hover:text-primary">Where these come from</Link>
            </p>
            <ul className="mt-4 flex flex-col gap-5">
                {(all ? reviews : reviews.slice(0, FIRST)).map((review) => <Review key={review.id} review={review} />)}
            </ul>
            {!all && reviews.length > FIRST && (
                <button type="button" onClick={() => setAll(true)} className="press mt-5 min-h-[48px] rounded-xl border border-line px-5 font-semibold text-ink transition hover:bg-band">
                    Show all {reviews.length} reviews
                </button>
            )}
        </section>
    );
};

export default ReviewList;
