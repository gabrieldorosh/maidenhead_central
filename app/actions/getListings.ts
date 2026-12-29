import { Prisma } from '@prisma/client';

import prisma from '../libs/prismadb';
import { publicListingWhere } from '../libs/listingVisibility';
import { toSafeListing } from '../libs/safeListing';

const TIMEZONE_SLACK_MS = 12 * 60 * 60 * 1000;

// These come straight from the web address, so anything could be there: a word
// where a number belongs, or the same thing twice. Skipped, as if not asked for.
const atLeast = (value: unknown) => {
  const number = typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN;
  return Number.isInteger(number) && number > 0 && number <= 1000 ? { gte: number } : undefined;
};
const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);

export interface IListingParams {
  guestCount?: number;
  roomCount?: number;
  bathroomCount?: number;
  startDate?: string;
  endDate?: string;
  locationValue?: string;
  category?: string;
}

interface IListingOptions {
  // Only for admin pages: include the calendar feed URL and iCal export
  // token, which are secrets. Kept out of IListingParams because the homepage
  // passes URL search params straight in.
  includePrivate?: boolean;
  // Only for admin pages: include hidden and archived listings
  includeHidden?: boolean;
}

export default async function getListings(
  { guestCount, roomCount, bathroomCount, startDate, endDate, locationValue, category }: IListingParams,
  { includePrivate = false, includeHidden = false }: IListingOptions = {}
) {
  // Prisma ignores filters that are undefined
  const where: Prisma.ListingWhereInput = {
    ...(!includeHidden && publicListingWhere),
    category: text(category),
    locationValue: text(locationValue),
    roomCount: atLeast(roomCount),
    guestCount: atLeast(guestCount),
    bathroomCount: atLeast(bathroomCount),
    NOT: startDate && endDate ? bookedBetween(new Date(startDate), new Date(endDate)) : undefined,
  };
  const listings = await prisma.listing.findMany({ where, orderBy: { createdAt: 'desc' } });
  return listings.map((listing) => toSafeListing(listing, includePrivate));
}

// Homes with a stay that overlaps the search. A stay ending on another's
// check-in day (or starting on its check-out day) doesn't overlap. Search dates
// are local midnights from the browser while imported reservations are stored
// at UTC midnight, so allow 12 hours of slack either side.
function bookedBetween(start: Date, end: Date): Prisma.ListingWhereInput | undefined {
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return undefined;
  return {
    reservations: {
      some: {
        OR: [{
          startDate: { lt: new Date(end.getTime() - TIMEZONE_SLACK_MS) },
          endDate: { gt: new Date(start.getTime() + TIMEZONE_SLACK_MS) },
        }],
      },
    },
  };
}
