'use client';

import { useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';

import FavouriteButton from '../FavouriteButton';
import Search from '../navbar/Search';
import useCountries from '@/app/hooks/useCountries';
import { SafeListing, SafeUser } from '@/app/types';

interface HomeShowcaseProps {
    coreListings: SafeListing[];
    additionalListings: SafeListing[];
    currentUser?: SafeUser | null;
}

interface HomeCardProps {
    listing: SafeListing;
    currentUser?: SafeUser | null;
    index?: number;
}

const HomeCard: React.FC<HomeCardProps> = ({
    listing,
    currentUser,
    index = 0,
}) => {
    const { getByValue } = useCountries();

    const location = useMemo(() => getByValue(listing.locationValue), [getByValue, listing.locationValue]);

    return (
        <article
            className={`
                home-fade-up
                group
                relative
                cursor-pointer
                overflow-hidden
                rounded-3xl
                border
                border-slate-200/80
                bg-white
                shadow-[0_18px_45px_-32px_rgba(10,23,55,0.5)]
                transition-all
                duration-500
                hover:-translate-y-1
                hover:shadow-[0_28px_64px_-36px_rgba(10,23,55,0.58)]
                min-h-[420px]
            `}
            style={{ animationDelay: `${Math.min(index * 120, 480)}ms` }}
        >
            <Link
                href={`/listings/${listing.id}`}
                className='absolute inset-0 z-10 rounded-3xl'
                aria-label={`Open ${listing.title}`}
            />

            <div className='relative aspect-[4/3] min-h-[240px] overflow-hidden'>
                <Image
                    src={listing.imageSrc}
                    alt={listing.title}
                    fill
                    className='object-cover transition-transform duration-700 group-hover:scale-105'
                    sizes='(max-width: 1024px) 100vw, 33vw'
                />
                <div className='absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent' />
                <div className='absolute top-4 right-4 z-20'>
                    <FavouriteButton
                        listingId={listing.id}
                        currentUser={currentUser}
                    />
                </div>
            </div>

            <div className='space-y-3 p-5 md:p-6'>
                <div className='flex items-start justify-between gap-4'>
                    <h3 className='property-title text-[1.55rem] font-semibold leading-tight text-slate-900 md:text-[1.65rem]'>
                        {listing.title}
                    </h3>
                    <div className='whitespace-nowrap rounded-full bg-[#1f2f38] px-3 py-1 text-sm font-semibold text-white'>
                        £ {listing.price} / night
                    </div>
                </div>

                <p className='line-clamp-2 text-sm leading-relaxed text-slate-700'>
                    {listing.description}
                </p>

                <div className='flex flex-wrap gap-2 pt-1 text-xs font-semibold uppercase tracking-[0.12em] text-slate-600'>
                    <span className='rounded-full bg-slate-100 px-3 py-1'>
                        {location?.label || 'Maidenhead'}
                    </span>
                    <span className='rounded-full bg-slate-100 px-3 py-1'>
                        {listing.guestCount} Guests
                    </span>
                    <span className='rounded-full bg-slate-100 px-3 py-1'>
                        Min {listing.minStay} Nights
                    </span>
                </div>
            </div>
        </article>
    );
};

const HomeCompactCard: React.FC<HomeCardProps> = ({
    listing,
    currentUser,
    index = 0,
}) => {
    const { getByValue } = useCountries();

    const location = useMemo(() => getByValue(listing.locationValue), [getByValue, listing.locationValue]);

    return (
        <article
            className='
                home-fade-up
                group
                relative
                cursor-pointer
                overflow-hidden
                rounded-2xl
                border
                border-slate-200/80
                bg-white
                shadow-[0_12px_30px_-26px_rgba(10,23,55,0.8)]
                transition-all
                duration-500
                hover:-translate-y-1
            '
            style={{ animationDelay: `${Math.min(index * 90, 450)}ms` }}
        >
            <Link
                href={`/listings/${listing.id}`}
                className='absolute inset-0 z-10 rounded-2xl'
                aria-label={`Open ${listing.title}`}
            />

            <div className='relative aspect-[4/3] overflow-hidden'>
                <Image
                    src={listing.imageSrc}
                    alt={listing.title}
                    fill
                    className='object-cover transition-transform duration-700 group-hover:scale-105'
                    sizes='(max-width: 768px) 100vw, 25vw'
                />
                <div className='absolute top-3 right-3 z-20'>
                    <FavouriteButton
                        listingId={listing.id}
                        currentUser={currentUser}
                    />
                </div>
            </div>

            <div className='space-y-2 p-4'>
                <h4 className='property-title line-clamp-1 text-[1.02rem] font-semibold text-slate-900'>
                    {listing.title}
                </h4>
                <p className='line-clamp-1 text-sm text-slate-600'>
                    {location?.label || 'Maidenhead'}
                </p>
                <div className='text-sm font-semibold text-slate-900'>
                    £ {listing.price} <span className='font-normal text-slate-600'>/ night</span>
                </div>
            </div>
        </article>
    );
};

const HomeShowcase: React.FC<HomeShowcaseProps> = ({
    coreListings,
    additionalListings,
    currentUser,
}) => {
    const { getByValue } = useCountries();
    const heroFeaturedListing = coreListings[0] || additionalListings[0];

    const heroLocation = useMemo(() => {
        if (!heroFeaturedListing?.locationValue) {
            return null;
        }

        return getByValue(heroFeaturedListing.locationValue);
    }, [getByValue, heroFeaturedListing?.locationValue]);

    return (
        <div className='relative pt-1 md:pt-6'>
            <section className='home-hero-shell relative overflow-hidden rounded-[1.6rem] border border-[#dbceb9]/85 px-4 py-6 sm:px-6 md:rounded-[2rem] md:px-10 md:py-10'>
                <div className='pointer-events-none absolute -left-14 top-8 h-48 w-48 rounded-full bg-sky-300/35 blur-3xl' />
                <div className='pointer-events-none absolute -right-20 bottom-0 h-56 w-56 rounded-full bg-orange-200/40 blur-3xl' />

                <div className='relative z-[1] grid gap-5 md:gap-6 lg:grid-cols-12 lg:gap-8'>
                    <div className='space-y-4 lg:col-span-7 lg:flex lg:flex-col lg:justify-between lg:py-3'>
                        <div className='space-y-5'>
                            <h1 className='section-title home-fade-up max-w-2xl text-[2.15rem] leading-[1.04] text-slate-900 sm:text-[2.6rem] md:text-[3.35rem] lg:text-[4rem]'>
                                Thoughtfully managed homes in Maidenhead, ready to book direct.
                            </h1>
                            <p className='home-fade-up max-w-xl text-sm leading-relaxed text-slate-700 sm:text-base md:text-lg'>
                                We are a local family-run portfolio in Berkshire. Instead of an endless marketplace, we focus on a small collection of homes and consistent guest care from enquiry to checkout.
                            </p>
                        </div>

                        <div className='home-fade-up flex flex-wrap gap-2 pt-1 text-xs text-slate-700 sm:gap-3 sm:pt-2 sm:text-sm'>
                            <span className='rounded-full bg-white/80 px-3 py-1.5 font-semibold shadow-sm sm:px-4 sm:py-2'>
                                Three curated homes
                            </span>
                            <span className='rounded-full bg-white/80 px-3 py-1.5 font-semibold shadow-sm sm:px-4 sm:py-2'>
                                Direct booking and payment
                            </span>
                            <span className='rounded-full bg-white/80 px-3 py-1.5 font-semibold shadow-sm sm:px-4 sm:py-2'>
                                Local support in Maidenhead
                            </span>
                        </div>
                    </div>

                    <div className='lg:col-span-5'>
                        {heroFeaturedListing ? (
                            <Link
                                href={`/listings/${heroFeaturedListing.id}`}
                                className='home-fade-up group relative block h-full min-h-[225px] overflow-hidden rounded-[1.4rem] border border-[#d7c8b2]/90 shadow-[0_20px_60px_-36px_rgba(15,23,42,0.45)] sm:min-h-[260px] md:min-h-[300px] md:rounded-[1.75rem]'
                                aria-label={`Open ${heroFeaturedListing.title}`}
                            >
                                <Image
                                    src={heroFeaturedListing.imageSrc}
                                    alt={heroFeaturedListing.title}
                                    fill
                                    className='object-cover transition-transform duration-700 group-hover:scale-105'
                                    sizes='(max-width: 1024px) 100vw, 40vw'
                                />
                                <div className='absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent' />
                                <div className='absolute inset-x-0 bottom-0 z-20 p-4 text-white sm:p-5 md:p-6'>
                                    <p className='text-xs font-semibold uppercase tracking-[0.18em] text-white/80'>
                                        Featured home
                                    </p>
                                    <h2 className='property-title mt-1 text-[1.45rem] font-semibold leading-tight text-white [text-shadow:0_2px_18px_rgba(0,0,0,0.68)] sm:text-[1.65rem] md:text-[1.85rem]'>
                                        {heroFeaturedListing.title}
                                    </h2>
                                    <div className='mt-2 flex flex-wrap gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-white/90 sm:mt-3 sm:text-xs sm:tracking-[0.12em]'>
                                        <span className='rounded-full bg-white/20 px-3 py-1'>
                                            {heroLocation?.label || 'Maidenhead'}
                                        </span>
                                        <span className='rounded-full bg-white/20 px-3 py-1'>
                                            {heroFeaturedListing.guestCount} Guests
                                        </span>
                                        <span className='rounded-full bg-white/20 px-3 py-1'>
                                            Min {heroFeaturedListing.minStay} Nights
                                        </span>
                                    </div>
                                </div>
                            </Link>
                        ) : (
                            <div className='home-fade-up flex h-full min-h-[300px] items-center justify-center rounded-[1.75rem] border border-[#d7c8b2]/90 bg-white/92 p-6 text-center shadow-[0_20px_60px_-36px_rgba(15,23,42,0.45)]'>
                                <p className='text-sm text-slate-600'>
                                    Your featured home preview will appear here once listings are available.
                                </p>
                            </div>
                        )}
                    </div>

                    <div className='lg:col-span-12'>
                        <div className='home-fade-up rounded-[1.25rem] border border-[#dacdb8]/85 bg-white/90 px-4 py-4 shadow-[0_18px_48px_-36px_rgba(15,23,42,0.45)] sm:px-5 md:rounded-[1.5rem] md:px-6 md:py-5'>
                            <div className='flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-4'>
                                <div>
                                    <p className='text-xs font-semibold uppercase tracking-[0.2em] text-slate-500'>
                                        Check availability
                                    </p>
                                    <p className='mt-1 text-sm text-slate-600'>
                                        Search dates and guests, then send your booking request in minutes.
                                    </p>
                                </div>
                                <div className='w-full md:w-auto md:min-w-[520px] [&>button]:w-full'>
                                    <Search />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section className='mt-8 md:mt-12'>
                <div className='mb-5 flex items-end justify-between gap-3'>
                    <div>
                        <h2 className='section-title text-3xl text-slate-900 md:text-4xl'>
                            Our homes
                        </h2>
                        <p className='text-sm text-slate-600 md:text-base'>
                            Our three permanent homes, each prepared to the same standard.
                        </p>
                    </div>
                </div>

                {coreListings.length > 0 && (
                    <div className='grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3'>
                        {coreListings.map((listing, index) => (
                            <HomeCard
                                key={listing.id}
                                listing={listing}
                                currentUser={currentUser}
                                index={index}
                            />
                        ))}
                    </div>
                )}
            </section>

            {additionalListings.length > 0 && (
                <section className='mt-14 border-t border-slate-200 pt-10'>
                    <div className='mb-5 space-y-1'>
                        <h3 className='section-title text-2xl text-slate-900 md:text-3xl'>
                            More homes
                        </h3>
                        <p className='text-sm text-slate-600 md:text-base'>
                            Occasionally available homes we manage for trusted partners.
                        </p>
                    </div>

                    <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3'>
                        {additionalListings.map((listing, index) => (
                            <HomeCompactCard
                                key={listing.id}
                                listing={listing}
                                currentUser={currentUser}
                                index={index + 1}
                            />
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
};

export default HomeShowcase;
