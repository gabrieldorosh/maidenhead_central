import getCurrentUser from "./actions/getCurrentUser";
import getListings, { IListingParams } from "./actions/getListings";

import ClientOnly from "./components/ClientOnly";
import Container from "./components/Container";
import EmptyState from "./components/EmptyState";
import Heading from "./components/Heading";
import HomeShowcase from "./components/home/HomeShowcase";
import ListingCard from "./components/listings/ListingCard";

interface HomeProps {
  searchParams: IListingParams;
}

const Home = async ({ searchParams }: HomeProps) => {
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
      <ClientOnly>
        <EmptyState showReset />
      </ClientOnly>
    )
  }

  return (
    <ClientOnly>
      <Container>
        {hasActiveFilters ? (
          <section className="mt-4 surface-card p-6 md:mt-6 md:p-8">
            <Heading
level={1}
              title="Available homes"
              subtitle={`${listings.length} result${listings.length === 1 ? "" : "s"} for your current filters`}
            />
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
              {listings.map((listing) => (
                <ListingCard
                  key={listing.id}
                  data={listing}
                  currentUser={currentUser}
                />
              ))}
            </div>
          </section>
        ) : (
          <HomeShowcase
            coreListings={coreListings}
            additionalListings={additionalListings}
            currentUser={currentUser}
          />
        )}
      </Container>
    </ClientOnly>
  )
}

export default Home;