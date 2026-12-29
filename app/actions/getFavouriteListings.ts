import prisma from '@/app/libs/prismadb';
import { publicListingWhere } from '@/app/libs/listingVisibility';
import { toSafeListing } from '@/app/libs/safeListing';
import getCurrentUser from './getCurrentUser';

export default async function getFavouriteListings() {
    const currentUser = await getCurrentUser();
    if (!currentUser) return [];

    const favourites = await prisma.listing.findMany({
        where: { id: { in: currentUser.favouriteIds }, ...publicListingWhere },
    });
    return favourites.map((listing) => toSafeListing(listing));
}
