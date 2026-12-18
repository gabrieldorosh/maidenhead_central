import Container from "../components/Container";
import PageHeader from "../components/account/PageHeader";
import ListingCard from "../components/listings/ListingCard";
import { SafeListing, SafeUser } from "../types";

interface FavouritesClientProps {
    listings: SafeListing[];
    currentUser?: SafeUser | null;
}

const FavouritesClient: React.FC<FavouritesClientProps> = ({
    listings,
    currentUser,
}) => {
    return (
        <Container>
            <PageHeader title="Saved homes" subtitle="Homes you've saved for later. Tap the heart again to remove one." />
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                    {listings.map((listing) => (
                        <ListingCard
                            key={listing.id}
                            data={listing}
                            currentUser={currentUser}
                        />
                    ))}
            </div>
        </Container>
    )
}

export default FavouritesClient;