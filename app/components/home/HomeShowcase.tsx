'use client';

import Link from 'next/link';

import Image from 'next/image';
import { BiSearch } from 'react-icons/bi';

import Container from '../Container';
import { DIRECT_BOOKING_DISCOUNT_PERCENT } from '@/app/libs/pricing';
import ListingCard from '../listings/ListingCard';
import useSearchModal from '@/app/hooks/useSearchModal';
import { SafeListing, SafeUser } from '@/app/types';

interface HomeShowcaseProps {
    coreListings: SafeListing[];
    additionalListings: SafeListing[];
    currentUser?: SafeUser | null;
}

const BOOKING_STEPS = [
    { title: 'Send a request', text: "Pick your dates and tell us who's coming. You don't pay anything yet." },
    { title: 'We reply by email', text: 'If we accept, you get our bank details and a booking reference.' },
    { title: 'Pay by bank transfer', text: 'Your booking is confirmed as soon as the payment reaches us.' },
    { title: 'Arrive', text: 'Your door code and check-in details arrive on the morning of your stay.' },
];

// Star from the logo, used as the one small ornament
const Sparkle = ({ className = '' }: { className?: string }) => (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
        <path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" fill="currentColor" />
    </svg>
);

const HomeShowcase: React.FC<HomeShowcaseProps> = ({
    coreListings,
    additionalListings,
    currentUser,
}) => {
    const searchModal = useSearchModal();
    const featured = coreListings[0] || additionalListings[0];
    // The first card already shows the cover, so the hero uses the next photo when there is one
    const heroPhoto = featured?.images?.find((src) => src && src !== featured.imageSrc) || featured?.imageSrc;

    return (
        <>
            <section className="py-10 md:py-16">
                <Container>
                    <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
                        <div>
                            <h1 className="section-title home-fade-up max-w-[15ch] text-[2.3rem] leading-[1.04] sm:text-5xl lg:text-[3.6rem]">
                                Stay in the heart of Maidenhead
                            </h1>
                            <p className="home-fade-up mt-4 max-w-[46ch] text-lg leading-relaxed text-slate-600">
                                Family-run homes near the station and the Thames. Book direct with us, pay by bank transfer, and get your door code on the morning you arrive.
                            </p>
                            <button
                                type="button"
                                onClick={searchModal.onOpen}
                                className="home-fade-up mt-7 grid w-full max-w-xl grid-cols-2 overflow-hidden rounded-2xl border border-line bg-white text-left shadow-[0_18px_40px_-28px_rgba(0,40,110,0.55)] transition hover:border-primary/40 sm:grid-cols-[1fr_1fr_auto]"
                            >
                                <span className="border-b border-r border-line px-4 py-3 sm:border-b-0">
                                    <span className="block text-sm text-slate-600">Dates</span>
                                    <span className="font-semibold text-ink">Add dates</span>
                                </span>
                                <span className="border-b border-line px-4 py-3 sm:border-b-0 sm:border-r">
                                    <span className="block text-sm text-slate-600">Guests</span>
                                    <span className="font-semibold text-ink">Add guests</span>
                                </span>
                                <span className="col-span-2 m-2 flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-primary px-6 font-bold text-white sm:col-span-1">
                                    <BiSearch size={18} aria-hidden="true" />
                                    Check availability
                                </span>
                            </button>
                            <p className="home-fade-up mt-4 inline-flex items-center gap-2 text-[0.95rem] font-semibold text-ink">
                                <Sparkle className="h-4 w-4 shrink-0 text-primary" />
                                {DIRECT_BOOKING_DISCOUNT_PERCENT}% off every stay when you book direct with us
                            </p>
                        </div>

                        {featured && (
                            <div className="home-fade-up relative aspect-[5/4] overflow-hidden rounded-3xl bg-band">
                                <Image
                                    src={heroPhoto}
                                    alt={featured.title}
                                    fill
                                    preload
                                    fetchPriority="high"
                                    className="object-cover"
                                    sizes="(max-width: 1024px) 100vw, 45vw"
                                />
                                {featured.badge && (
                                    <span className="absolute left-4 top-4 inline-flex max-w-[calc(100%-2rem)] items-center gap-1.5 overflow-hidden rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-ink">
                                        <Sparkle className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                                        <span className="truncate">{featured.badge}</span>
                                    </span>
                                )}
                            </div>
                        )}
                    </div>
                </Container>
            </section>

            <section className="bg-band py-12 md:py-16" aria-labelledby="our-homes">
                <Container>
                    <h2 id="our-homes" className="section-title text-3xl md:text-4xl">Our homes</h2>
                    <p className="mt-1 text-slate-600">Each one managed by us and cleaned to the same standard.</p>
                    <div className="mt-7 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                        {coreListings.map((listing) => (
                            <ListingCard key={listing.id} data={listing} currentUser={currentUser} />
                        ))}
                    </div>

                    {additionalListings.length > 0 && (
                        <>
                            <h3 className="section-title mt-14 text-2xl">More homes</h3>
                            <p className="mt-1 text-slate-600">Occasionally available homes we manage for trusted partners.</p>
                            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                                {additionalListings.map((listing) => (
                                    <ListingCard key={listing.id} data={listing} currentUser={currentUser} />
                                ))}
                            </div>
                        </>
                    )}
                </Container>
            </section>

            {/* How booking works: a numbered timeline rather than cards */}
            <section id="how-booking-works" className="scroll-mt-24 py-12 md:py-16" aria-labelledby="how-heading">
                <Container>
                    <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,2fr)] lg:gap-14">
                        <div>
                            <h2 id="how-heading" className="section-title text-3xl md:text-4xl">How booking works</h2>
                            <p className="mt-2 text-slate-600">
                                Book direct with us, no booking platform in the middle.{' '}
                                <Link href="/faq" className="font-semibold text-primary underline-offset-4 hover:underline">Read the FAQs</Link>
                            </p>
                        </div>
                        <ol className="relative grid gap-7 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
                            {BOOKING_STEPS.map((step, i) => (
                                <li key={step.title} className="relative flex gap-4 lg:flex-col lg:gap-3">
                                    {/* Line to the next step on wide screens */}
                                    {i < BOOKING_STEPS.length - 1 && (
                                        <span aria-hidden="true" className="absolute -right-3 left-14 top-5 hidden h-px bg-line lg:block" />
                                    )}
                                    <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary text-base font-extrabold text-white ">
                                        {i + 1}
                                    </span>
                                    <div>
                                        <h3 className="font-bold text-ink">{step.title}</h3>
                                        <p className="mt-1 text-sm leading-relaxed text-slate-600">{step.text}</p>
                                    </div>
                                </li>
                            ))}
                        </ol>
                    </div>
                </Container>
            </section>
        </>
    );
};

export default HomeShowcase;
