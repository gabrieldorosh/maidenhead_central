'use client';

import Link from 'next/link';

import { BiSearch } from 'react-icons/bi';
import { LuCalendarDays, LuCreditCard, LuKeyRound, LuLandmark, LuMail } from 'react-icons/lu';

import Container from '../Container';
import ListingCard from '../listings/ListingCard';
import HeroSlideshow, { heroSlides } from './HeroSlideshow';
import useSearchModal from '@/app/hooks/useSearchModal';
import { DIRECT_BOOKING_DISCOUNT_PERCENT } from '@/app/libs/pricing';
import { SafeListing, SafeUser } from '@/app/types';

interface HomeShowcaseProps {
    coreListings: SafeListing[];
    additionalListings: SafeListing[];
    currentUser?: SafeUser | null;
    cardPayments?: boolean;
}

const bookingSteps = (cardPayments?: boolean) => [
    { icon: LuCalendarDays, title: 'Send a request', text: "Pick your dates and tell us who's coming. You don't pay anything yet." },
    { icon: LuMail, title: 'We reply by email', text: cardPayments ? 'If we accept, you get a booking reference and how to pay.' : 'If we accept, you get our bank details and a booking reference.' },
    {
        icon: cardPayments ? LuCreditCard : LuLandmark,
        title: cardPayments ? 'Pay by card or bank transfer' : 'Pay by bank transfer',
        text: 'Your booking is confirmed as soon as the payment reaches us.',
    },
    { icon: LuKeyRound, title: 'Arrive', text: "We email the address and directions once you've paid, and your door code 30 minutes before check-in." },
];

const HomeShowcase: React.FC<HomeShowcaseProps> = ({
    coreListings,
    additionalListings,
    currentUser,
    cardPayments,
}) => {
    const searchModal = useSearchModal();
    // Published homes first; auto-scrolls through a few photos of each
    const slides = heroSlides([...coreListings, ...additionalListings]);

    return (
        <>
            <section className="py-10 md:py-16">
                <Container>
                    <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
                        <div>
                            <h1 className="section-title home-fade-up max-w-[15ch] text-[2.3rem] leading-[1.04] sm:text-5xl lg:text-[3.6rem]">
                                Stay in Maidenhead
                            </h1>
                            <p className="home-fade-up mt-4 max-w-[46ch] text-lg leading-relaxed text-slate-600">
                                Our family&apos;s homes around Maidenhead, for work trips, family visits and weekends away. Send a request and we&apos;ll get back to you.
                            </p>
                            <button
                                type="button"
                                onClick={searchModal.onOpen}
                                className="group home-fade-up mt-7 grid w-full max-w-xl grid-cols-2 overflow-hidden rounded-[1.25rem] border border-line bg-white text-left shadow-[0_18px_40px_-28px_rgba(0,40,110,0.55)] transition hover:border-primary/40 sm:grid-cols-[1fr_1fr_auto]"
                            >
                                <span className="border-b border-r border-line px-4 py-3 sm:border-b-0">
                                    <span className="block text-sm text-slate-600">Dates</span>
                                    <span className="font-semibold text-ink">Add dates</span>
                                </span>
                                <span className="border-b border-line px-4 py-3 sm:border-b-0 sm:border-r">
                                    <span className="block text-sm text-slate-600">Guests</span>
                                    <span className="font-semibold text-ink">Add guests</span>
                                </span>
                                {/* The box's corner less the gap around the button, so the gap stays even */}
                                <span className="col-span-2 m-2 flex min-h-[48px] items-center justify-center gap-2 rounded-[calc(1.25rem-9px)] bg-primary px-6 font-bold text-white transition-transform group-active:scale-[0.96] motion-reduce:transform-none sm:col-span-1">
                                    <BiSearch size={18} aria-hidden="true" />
                                    Check availability
                                </span>
                            </button>
                            <p className="home-fade-up mt-4 inline-flex items-center gap-2 text-[0.95rem] font-semibold text-ink">
                                <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 shrink-0 text-gold">
                                    <path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" fill="currentColor" />
                                </svg>
                                <span>
                                    <span className="font-extrabold text-primary">{DIRECT_BOOKING_DISCOUNT_PERCENT}% off every stay</span>{' '}
                                    when you book direct with us
                                </span>
                            </p>
                        </div>

                        <HeroSlideshow slides={slides} />
                    </div>
                </Container>
            </section>

            <section className="bg-band pb-[5.25rem] pt-12 md:pb-[7.5rem] md:pt-16" aria-labelledby="our-homes">
                <Container>
                    <h2 id="our-homes" className="section-title text-3xl md:text-4xl">Our homes</h2>
                    <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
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

            {/* How booking works: four steps with icons. Its rounded top overlaps the
                band above, which has the same height added to its bottom padding */}
            <section id="how-booking-works" className="relative -mt-9 scroll-mt-16 rounded-t-[2.25rem] bg-white pb-12 pt-11 md:-mt-14 md:rounded-t-[3.5rem] md:pb-16 md:pt-[4.5rem]" aria-labelledby="how-heading">
                <Container>
                    <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,2fr)] lg:gap-14">
                        <div>
                            <h2 id="how-heading" className="section-title text-3xl md:text-4xl">How booking works</h2>
                            <p className="mt-2 text-slate-600">
                                Book direct with us, no booking platform in the middle.{' '}
                                <Link href="/faq" className="font-semibold text-primary underline-offset-4 hover:underline">Read the FAQs</Link>
                            </p>
                        </div>
                        <ol className="grid gap-7 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
                            {bookingSteps(cardPayments).map(({ icon: Icon, title, text }) => (
                                <li key={title} className="flex gap-4 lg:flex-col lg:gap-3">
                                    <Icon aria-hidden="true" className="h-7 w-7 shrink-0 text-primary" strokeWidth={1.8} />
                                    <div>
                                        <h3 className="font-bold text-ink">{title}</h3>
                                        <p className="mt-1 text-sm leading-relaxed text-slate-600">{text}</p>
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
