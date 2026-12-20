import getCurrentUser from "@/app/actions/getCurrentUser";
import getListings, { IListingParams } from "@/app/actions/getListings";

import Container from "@/app/components/Container";
import EmptyState from "@/app/components/EmptyState";
import HomeShowcase from "@/app/components/home/HomeShowcase";
import SearchResultsHeader from "@/app/components/home/SearchResultsHeader";
import ListingCard from "@/app/components/listings/ListingCard";
import { guestsParam } from "@/app/libs/pricing";

interface HomeProps {
  searchParams: Promise<IListingParams>;
}

const Home = async ({ searchParams: searchParamsPromise }: HomeProps) => {
  const searchParams = await searchParamsPromise;
  const listings = await getListings(searchParams);
  const currentUser = await getCurrentUser();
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
      <HomeShowcase
        coreListings={coreListings}
        additionalListings={additionalListings}
        currentUser={currentUser}
      />
    )
  }

  return (
    <Container>
      <section className="py-8 md:py-12">
        <SearchResultsHeader resultCount={listings.length} />
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {listings.map((listing) => (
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

export default Home;
