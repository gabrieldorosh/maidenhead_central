'use client';

import { BADGES_ENABLED } from '@/app/libs/features';
import axios from "axios";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import { useForm, FieldValues, SubmitHandler } from "react-hook-form";
import { useEdgeFade } from "@/app/hooks/useEdgeFade";
import { useGlideToTab } from "@/app/hooks/useGlideToTab";
import { useUnsavedChangesWarning } from "@/app/hooks/useUnsavedChangesWarning";
import { IoChevronBack, IoEyeOutline } from "react-icons/io5";

import { PublicUser, SafeListing } from "@/app/types";
import Container from "@/app/components/Container";
import IcsUrlManager from "@/app/components/IcsUrlManager";
import IcalExportManager from "@/app/components/IcalExportManager";
import ListingVisibilityControl from "@/app/components/listings/ListingVisibilityControl";
import GuestInfoManager from "@/app/components/GuestInfoManager";
import BlockedDatesManager from "@/app/components/BlockedDatesManager";
import SlidingMark from "@/app/components/SlidingMark";
import SyncStatusNote from "@/app/components/SyncStatusNote";
import CalendarFeedsManager from "@/app/components/CalendarFeedsManager";
import Input from "@/app/components/inputs/Input";
import PhotoManager from "@/app/components/listings/PhotoManager";
import DiscountsManager from "@/app/components/DiscountsManager";
import AmenitiesManager from "@/app/components/AmenitiesManager";
import RoomsManager from "@/app/components/RoomsManager";
import ExtrasManager from "@/app/components/ExtrasManager";
import ReviewsManager from "@/app/components/ReviewsManager";
import { HostReview } from "@/app/libs/reviews";
import HostManager from "@/app/components/listings/HostManager";
import { MAX_SLUG_LENGTH, listingPath, listingSlug } from "@/app/libs/listingAddress";
import { isObjectId } from "@/app/libs/objectId";
import { visibilityOf } from "@/app/libs/listingVisibility";

interface ListingManageClientProps {
    listing: SafeListing & {
        user: PublicUser;
    };
    reviews: HostReview[];
}

const SECTIONS = [
    { id: 'photos', label: 'Photos' },
    { id: 'basics', label: 'Details and price' },
    { id: 'rooms', label: 'Rooms and access' },
    { id: 'amenities', label: 'What it has' },
    { id: 'extras', label: 'Extras' },
    { id: 'discounts', label: 'Discounts' },
    { id: 'reviews', label: 'Reviews' },
    { id: 'visibility', label: 'Visibility' },
    { id: 'calendar', label: 'Calendars' },
    { id: 'blocked-dates', label: 'Block dates' },
    { id: 'check-in', label: 'Check-in details' },
    { id: 'host', label: 'Host' },
];

const atLeast = (min: number, message: string) => ({
    valueAsNumber: true,
    min: { value: min, message },
});

// Settings for one home, in sections with a jump list at the top
const ListingManageClient: React.FC<ListingManageClientProps> = ({
    listing,
    reviews,
}) => {
    const router = useRouter();
    const [currentIcsUrl, setCurrentIcsUrl] = useState(listing.icsUrl);
    const [isLoading, setIsLoading] = useState(false);

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors, isDirty }
    } = useForm<FieldValues>({
        defaultValues: {
            guestCount: listing.guestCount,
            roomCount: listing.roomCount,
            bathroomCount: listing.bathroomCount,
            price: listing.price,
            minStay: listing.minStay || 2,
            badge: listing.badge ?? '',
            includedGuests: listing.includedGuests ?? '',
            extraGuestFee: listing.extraGuestFee ?? '',
            cleaningFee: listing.cleaningFee ?? '',
            title: listing.title,
            slug: isObjectId(listingSlug(listing)) ? '' : listingSlug(listing),
            description: listing.description
        }
    });

    useUnsavedChangesWarning(isDirty && !isLoading);

    const onSubmit: SubmitHandler<FieldValues> = async (data) => {
        if (isLoading) return;
        setIsLoading(true);
        try {
            const { data: saved } = await axios.patch(`/api/listings/${listing.id}`, {
                guestCount: data.guestCount,
                roomCount: data.roomCount,
                bathroomCount: data.bathroomCount,
                price: data.price,
                minStay: data.minStay,
                badge: data.badge,
                includedGuests: data.includedGuests === '' ? null : Number(data.includedGuests),
                extraGuestFee: data.extraGuestFee === '' ? null : data.extraGuestFee,
                cleaningFee: data.cleaningFee === '' ? null : data.cleaningFee,
                title: data.title,
                slug: data.slug,
                description: data.description
            });
            toast.success('Listing updated successfully');
            reset({ ...data, slug: saved.slug ?? '' }); // the address is tidied when saved
            router.refresh();
        } catch (error) {
            console.error('Error updating listing:', error);
            const message = axios.isAxiosError(error) ? error.response?.data?.error : null;
            toast.error(message || "Couldn't save the changes. Try again.");
        } finally {
            setIsLoading(false);
        }
    };

    const sectionsRef = useRef<HTMLDivElement>(null);

    // Highlight the section nearest the top of the screen
    const [activeSection, setActiveSection] = useState<string>(SECTIONS[0].id);
    useEffect(() => {
        const onScroll = () => {
            let current = SECTIONS[0].id;
            for (const { id } of SECTIONS) {
                const el = document.getElementById(id);
                if (el && el.getBoundingClientRect().top <= 196) current = id;
            }
            setActiveSection(current);
        };
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    useEdgeFade(sectionsRef);
    useGlideToTab(sectionsRef, activeSection);

    // Once the heading has scrolled away, the sticky bar says which home this is.
    // 78px is when the bar (24px below) reaches the place it sticks with a name.
    const headingRef = useRef<HTMLDivElement>(null);
    const [headingGone, setHeadingGone] = useState(false);
    useEffect(() => {
        const heading = headingRef.current;
        if (!heading) return;
        const observer = new IntersectionObserver(([entry]) => setHeadingGone(!entry.isIntersecting), { rootMargin: '-78px 0px 0px 0px' });
        observer.observe(heading);
        return () => observer.disconnect();
    }, []);

    const card = "scroll-mt-44 rounded-2xl border border-line bg-white p-5 md:p-6";

    return (
        <Container>
            <Link href="/listings" className="mb-3 inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-slate-600 hover:text-primary">
                <IoChevronBack size={16} aria-hidden="true" />
                All listings
            </Link>
            <div ref={headingRef} className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h1 className="section-title text-3xl md:text-[2.25rem]">{listing.title}</h1>
                    <p className="mt-1 text-slate-600">
                        Manage &quot;{listing.title}&quot;: price, visibility, calendar sync and what guests get on arrival day.
                    </p>
                </div>
                <Link href={listingPath(listing)} className="press inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold text-ink transition hover:bg-band">
                    <IoEyeOutline size={18} aria-hidden="true" />
                    View public page
                </Link>
            </div>

            {/* Stays under the site header while scrolling, with the section in view highlighted */}
            <nav aria-label="Sections" className={`sticky z-20 -mx-4 mb-6 border-b border-line bg-white sm:mx-0 sm:rounded-b-xl ${headingGone ? 'top-[102px]' : 'top-[68px]'}`}>
                {headingGone && (
                    <p aria-hidden="true" data-testid="editing-home" className="absolute inset-x-0 bottom-full h-[34px] truncate bg-white px-4 pt-2.5 font-bold leading-6 text-ink sm:px-0">{listing.title}</p>
                )}
                <div ref={sectionsRef} className="group/tabs relative flex gap-2 overflow-x-auto px-4 py-2.5 [scrollbar-width:none] sm:px-0">
                    <SlidingMark className="inset-y-2.5 rounded-full bg-primary" />
                    {SECTIONS.map((section) => (
                        <a
                            key={section.id}
                            href={`#${section.id}`}
                            aria-current={activeSection === section.id ? 'true' : undefined}
                            className={`relative flex min-h-[40px] shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition-colors duration-200 ${activeSection === section.id ? 'border-primary bg-primary text-white group-data-[sliding]/tabs:border-transparent group-data-[sliding]/tabs:bg-transparent' : 'border-line text-slate-700 hover:border-primary/40 hover:text-primary'}`}
                        >
                            {section.label}
                        </a>
                    ))}
                </div>
            </nav>

            <div className="flex flex-col gap-6">
                <section id="photos" className="scroll-mt-44">
                    <PhotoManager listingId={listing.id} imageSrc={listing.imageSrc} images={listing.images ?? []} slideshowImages={listing.slideshowImages ?? []} />
                </section>

                <section id="basics" className={card} aria-labelledby="basics-heading">
                    <h2 id="basics-heading" className="text-xl font-bold text-ink">Details and price</h2>
                    <p className="mt-1 text-sm text-slate-600">The name, description, price and rooms guests see.</p>
                    <form onSubmit={handleSubmit(onSubmit)} className="mt-5">
                        <div className="mb-4 flex flex-col gap-4">
                            <Input id="title" label="Name" hint='Keep it short, like "Stonefield Park". It shows on cards, the listing page and emails.'
                                required requiredMessage="Enter a name for this home"
                                rules={{ maxLength: { value: 60, message: 'Keep the name to 60 characters or fewer' } }}
                                register={register} errors={errors} disabled={isLoading} />
                            <Input id="slug" label="Web address" hint='The end of the link to this home, like "stonefield-park". Leave empty to make it from the name. Old links keep working.'
                                rules={{ maxLength: { value: MAX_SLUG_LENGTH, message: `Keep the web address to ${MAX_SLUG_LENGTH} characters or fewer` } }}
                                register={register} errors={errors} disabled={isLoading} />
                            <div>
                                <label htmlFor="description" className="mb-1.5 block text-sm font-semibold text-ink">Description</label>
                                <p className="mb-1.5 text-sm text-slate-600">You can use Markdown: **bold**, *italic*, lists starting with -, and ## headings.</p>
                                <textarea id="description" rows={8} disabled={isLoading}
                                    {...register('description', { required: 'Enter a description' })}
                                    aria-invalid={errors.description ? true : undefined}
                                    aria-describedby={errors.description ? 'description-error' : undefined}
                                    className="w-full rounded-xl border border-field p-3 outline-none transition focus:border-primary disabled:cursor-not-allowed disabled:opacity-70" />
                                {errors.description && <p id="description-error" role="alert" className="mt-1.5 text-sm font-medium text-rose-700">{String(errors.description.message)}</p>}
                            </div>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            <Input id="price" label="Price per night" type="number" formatPrice required requiredMessage="Enter the price per night"
                                rules={atLeast(1, 'The price must be at least £1')} register={register} errors={errors} disabled={isLoading} />
                            <Input id="minStay" label="Minimum stay (nights)" type="number" required requiredMessage="Enter the minimum number of nights"
                                rules={atLeast(1, 'The minimum stay is at least 1 night')} register={register} errors={errors} disabled={isLoading} />
                            <Input id="guestCount" label="Maximum guests" type="number" required requiredMessage="Enter how many guests can stay"
                                rules={atLeast(1, 'At least 1 guest')} register={register} errors={errors} disabled={isLoading} />
                            <Input id="roomCount" label="Bedrooms" type="number" hint="Leave out any that cost extra" required requiredMessage="Enter the number of bedrooms"
                                rules={atLeast(1, 'At least 1 bedroom')} register={register} errors={errors} disabled={isLoading} />
                            <Input id="bathroomCount" label="Bathrooms" type="number" hint="Leave out any that cost extra" required requiredMessage="Enter the number of bathrooms"
                                rules={atLeast(1, 'At least 1 bathroom')} register={register} errors={errors} disabled={isLoading} />
                        </div>
                        <div className="mt-4 max-w-md">
                            <Input id="cleaningFee" label="Cleaning fee" type="number" formatPrice
                                hint="Added once to every stay booked on the website. The 5% direct booking discount applies, but special offers don't."
                                rules={{ validate: (v) => v === '' || (/^\d+(\.\d{1,2})?$/.test(String(v))) || 'Enter an amount like 160 or 159.99, or leave empty' }}
                                register={register} errors={errors} disabled={isLoading} />
                        </div>
                        <div className="mt-6">
                            <h3 className="font-bold text-ink">Extra guests</h3>
                            <p className="mt-1 text-sm text-slate-600">
                                Optional. Charge more per night for bigger groups, like Airbnb&apos;s extra guest fee. Leave both empty to keep one price.
                            </p>
                            <div className="mt-3 grid gap-4 sm:grid-cols-2">
                                <Input id="includedGuests" label="Guests included in the price" type="number"
                                    hint="e.g. 6: the nightly price covers up to 6 guests"
                                    rules={{ validate: (v) => v === '' || (Number.isInteger(Number(v)) && Number(v) >= 1) || 'Enter 1 or more, or leave empty' }}
                                    register={register} errors={errors} disabled={isLoading} />
                                <Input id="extraGuestFee" label="Extra guest fee per night" type="number" formatPrice
                                    hint="e.g. 30: each guest over the number above adds £30 a night"
                                    rules={{ validate: (v) => v === '' || (/^\d+(\.\d{1,2})?$/.test(String(v))) || 'Enter an amount like 30 or 30.50, or leave empty' }}
                                    register={register} errors={errors} disabled={isLoading} />
                            </div>
                        </div>
                        {BADGES_ENABLED && (
                        <div className="mt-4 max-w-md">
                            <Input id="badge" label="Badge" hint='A short fact shown on the photo, like "Our largest home". Leave empty for none.'
                                rules={{ maxLength: { value: 24, message: 'Keep the badge to 24 characters or fewer' } }}
                                register={register} errors={errors} disabled={isLoading} />
                        </div>
                        )}
                        {/* Sticks to the bottom of the screen while there are unsaved changes, so Save stays in reach */}
                        <div className={`mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${isDirty ? 'sticky bottom-0 z-10 -mx-5 border-t border-line bg-white px-5 py-3 md:-mx-6 md:px-6 shadow-[0_-12px_24px_-20px_rgba(0,40,110,0.5)]' : ''}`}>
                            <p className={`text-sm ${isDirty ? 'font-semibold text-ink' : 'text-slate-600'}`} role="status">
                                {isDirty ? 'You have unsaved changes.' : 'No unsaved changes.'}
                            </p>
                            <button
                                type="submit"
                                disabled={!isDirty || isLoading}
                                className="press min-h-[48px] rounded-xl bg-primary px-6 font-bold text-white transition hover:bg-primary-deep disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {isLoading ? 'Saving…' : 'Save changes'}
                            </button>
                        </div>
                    </form>
                </section>

                <section id="rooms" className={card} aria-labelledby="rooms-heading">
                    <h2 id="rooms-heading" className="text-xl font-bold text-ink">Rooms and access</h2>
                    <p className="mt-1 text-sm text-slate-600">The beds and bathrooms, so guests can work out who sleeps where. It shows on the listing page.</p>
                    <RoomsManager
                        listingId={listing.id}
                        guestCount={listing.guestCount}
                        rooms={listing.rooms ?? []}
                        madeUpBeds={listing.madeUpBeds ?? null}
                        accessNotes={listing.accessNotes ?? null}
                    />
                </section>

                <section id="amenities" className={card} aria-labelledby="amenities-heading">
                    <h2 id="amenities-heading" className="text-xl font-bold text-ink">What this home has</h2>
                    <p className="mt-1 text-sm text-slate-600">Tick what guests can use. It shows on the listing page.</p>
                    <AmenitiesManager listingId={listing.id} amenities={listing.amenities ?? []} />
                </section>

                <section id="extras" className={card} aria-labelledby="extras-heading">
                    <h2 id="extras-heading" className="text-xl font-bold text-ink">Extras</h2>
                    <p className="mt-1 text-sm text-slate-600">
                        Things guests can add when they book, like an extra room, a cot or a high chair. Use a price of 0 for free extras you want to know about.
                    </p>
                    <ExtrasManager listingId={listing.id} extras={listing.extras ?? []} />
                </section>

                <section id="discounts" className={card} aria-labelledby="discounts-heading">
                    <h2 id="discounts-heading" className="text-xl font-bold text-ink">Discounts</h2>
                    <p className="mt-1 text-sm text-slate-600">
                        Special offers, like Airbnb&apos;s. If more than one fits a stay, the guest gets the best one. The 5% direct booking discount then comes off what&apos;s left and the cleaning fee.
                    </p>
                    <DiscountsManager listingId={listing.id} discounts={listing.discounts ?? []} />
                </section>

                <section id="reviews" className={card} aria-labelledby="reviews-heading">
                    <h2 id="reviews-heading" className="text-xl font-bold text-ink">Reviews</h2>
                    <p className="mt-1 text-sm text-slate-600">
                        Guests who book on the website get a link in their thank-you email. Reviews show straight away, good or bad.
                    </p>
                    <ReviewsManager listingId={listing.id} reviews={reviews} />
                </section>

                <section id="visibility" className="scroll-mt-44">
                    <ListingVisibilityControl
                        listingId={listing.id}
                        visibility={visibilityOf(listing)}
                    />
                </section>

                <section id="calendar" className={card} aria-labelledby="calendar-heading">
                    <h2 id="calendar-heading" className="text-xl font-bold text-ink">Calendars</h2>
                    <p className="mt-1 text-sm text-slate-600">
                        Keep Airbnb and this website in step so the same night can&apos;t be booked twice.
                    </p>
                    <div className="mt-4">
                        <SyncStatusNote listing={{ ...listing, icsUrl: currentIcsUrl }} />
                    </div>
                    <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-0 lg:divide-x lg:divide-line">
                        <div className="lg:pr-8">
                            <IcsUrlManager
                                listingId={listing.id}
                                currentIcsUrl={currentIcsUrl || ''}
                                onUpdate={setCurrentIcsUrl}
                            />
                            <div className="mt-6 border-t border-line pt-5">
                                <CalendarFeedsManager listingId={listing.id} />
                            </div>
                        </div>
                        <div className="border-t border-line pt-8 lg:border-t-0 lg:pl-8 lg:pt-0">
                            <IcalExportManager
                                listingId={listing.id}
                                currentToken={listing.icalExportToken}
                            />
                        </div>
                    </div>
                </section>

                <section id="blocked-dates" className="scroll-mt-44">
                    <BlockedDatesManager listingId={listing.id} />
                </section>

                <section id="check-in" className="scroll-mt-44">
                    <GuestInfoManager listingId={listing.id} />
                </section>

                <section id="host" className={card} aria-labelledby="host-heading">
                    <h2 id="host-heading" className="text-xl font-bold text-ink">Host</h2>
                    <p className="mt-1 text-sm text-slate-600">The name and photo guests see under &quot;Hosted by&quot; on the listing page. The WhatsApp number is on the <Link href="/team" className="font-semibold text-primary underline">Team page</Link>.</p>
                    <HostManager
                        listingId={listing.id}
                        hostName={listing.hostName ?? null}
                        hostImage={listing.hostImage ?? null}
                        hostBio={listing.hostBio ?? null}
                        accountName={listing.user?.name ?? null}
                    />
                </section>
            </div>
        </Container>
    );
};

export default ListingManageClient;
