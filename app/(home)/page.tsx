import type { Metadata } from "next";

import getCurrentUser from "@/app/actions/getCurrentUser";
import getListings, { IListingParams } from "@/app/actions/getListings";

import Container from "@/app/components/Container";
import EmptyState from "@/app/components/EmptyState";
import { cardPaymentsOn } from "@/app/libs/sumup";
import HomeShowcase from "@/app/components/home/HomeShowcase";
import SearchResultsHeader from "@/app/components/home/SearchResultsHeader";
import ListingCard from "@/app/components/listings/ListingCard";
import JsonLd from "@/app/components/JsonLd";
import { businessData, siteData } from "@/app/libs/structuredData";
import { siteUrl } from "@/app/libs/siteUrl";
import { cardPrice, guestsParam } from "@/app/libs/pricing";
import { HomeSkeleton } from "@/app/components/Skeletons";
import quickPage from "@/app/components/quickPage";

// Searches (/?startDate=...) are the same page to a search engine
export const metadata: Metadata = { alternates: { canonical: "/" } };

interface HomeProps {
  searchParams: Promise<IListingParams>;
}

const Home = async ({ searchParams: searchParamsPromise }: HomeProps) => {
  const searchParams = await searchParamsPromise;
  const [listings, currentUser] = await Promise.all([getListings(searchParams), getCurrentUser()]);
  const hasActiveFilters = Boolean(
    searchParams?.locationValue ||
    searchParams?.startDate ||
    searchParams?.endDate ||
    searchParams?.guestCount ||
    searchParams?.roomCount ||
    searchParams?.bathroomCount ||
    searchParams?.category
  );

  const configuredCoreIds = (process.env.CORE_LISTING_IDS || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  const coreListings = configuredCoreIds.length
    ? listings.filter((listing) => configuredCoreIds.includes(listing.id))
    : listings.slice(0, 3);

  const coreIdSet = new Set(coreListings.map((listing) => listing.id));
  const additionalListings = listings.filter((listing) => !coreIdSet.has(listing.id));

  if (listings.length === 0) {
    return (
      <>
        <EmptyState showReset />
      </>
    )
  }

  if (!hasActiveFilters) {
    return (
      <>
        <JsonLd data={siteData(siteUrl())} />
        <JsonLd data={businessData(siteUrl())} />
        <HomeShowcase
          coreListings={coreListings}
          additionalListings={additionalListings}
          currentUser={currentUser}
          cardPayments={cardPaymentsOn()}
        />
      </>
    )
  }

  // Homes whose minimum stay is longer than the search still show, greyed
  // out, after the ones that can be booked
  const tooShort = (listing: typeof listings[number]) =>
    cardPrice(listing, { startDate: searchParams?.startDate, endDate: searchParams?.endDate }).tooShort;
  const bookable = listings.filter((listing) => !tooShort(listing));
  const needLonger = listings.filter(tooShort);

  return (
    <Container>
      <section className="py-8 md:py-12">
        <SearchResultsHeader
          resultCount={bookable.length}
          needLongerCount={needLonger.length}
          shortestStay={needLonger.length ? Math.min(...listings.map((l) => Math.max(1, l.minStay || 2))) : null}
        />
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {[...bookable, ...needLonger].map((listing) => (
            <ListingCard
              key={listing.id}
              data={listing}
              currentUser={currentUser}
              guests={guestsParam(searchParams?.guestCount)}
              startDate={searchParams?.startDate}
              endDate={searchParams?.endDate}
            />
          ))}
        </div>
      </section>
    </Container>
  )
}

export default quickPage(Home, <HomeSkeleton />);
