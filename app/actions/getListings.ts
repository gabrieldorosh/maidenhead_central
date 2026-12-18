import prisma from '../libs/prismadb';
import { ListingQuery } from '../types';
import { publicListingWhere } from '../libs/listingVisibility';

const TIMEZONE_SLACK_MS = 12 * 60 * 60 * 1000;

export interface IListingParams {
  userId?: string;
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
  params: IListingParams,
  options: IListingOptions = {}
) {
  try {
    const {
      userId,
      guestCount,
      roomCount,
      bathroomCount,
      startDate,
      endDate,
      locationValue,
      category
    } = params;

    const query: ListingQuery = {};

    if (!options.includeHidden) {
      query.OR = publicListingWhere.OR;
    }

    if (userId) {
      query.userId = userId;
    };

    if (category) {
      query.category = category;
    };

    if (roomCount) {
      query.roomCount = {
        gte: +roomCount, // Convert to number
      };
    };

    if (guestCount) {
      query.guestCount = {
        gte: +guestCount
      };
    };

    if (bathroomCount) {
      query.bathroomCount = {
        gte: +bathroomCount
      };
    };

    if (locationValue) {
      query.locationValue = locationValue;
    };

    if (startDate && endDate) {
      const searchStart = new Date(startDate);
      const searchEnd = new Date(endDate);

      if (!isNaN(searchStart.getTime()) && !isNaN(searchEnd.getTime())) {
        // Hide listings with any reservation that overlaps the stay. A stay
        // ending on another's check-in day (or starting on its check-out day)
        // doesn't overlap. Search dates are local midnights from the browser
        // while imported reservations are stored at UTC midnight, so allow 12
        // hours of slack either side.
        query.NOT = {
          reservations: {
            some: {
              OR: [
                {
                  startDate: { lt: new Date(searchEnd.getTime() - TIMEZONE_SLACK_MS) },
                  endDate: { gt: new Date(searchStart.getTime() + TIMEZONE_SLACK_MS) },
                },
              ]
            }
          }
        }
      }
    };

    const listings = await prisma.listing.findMany({
      where: query,
      orderBy: {
          createdAt: 'desc'
      }
    });

    const safeListings = listings.map((listing) => ({
      ...listing,
      icsUrl: options.includePrivate ? listing.icsUrl : null,
      icalExportToken: options.includePrivate ? listing.icalExportToken : null,
      createdAt: listing.createdAt.toISOString(),
      lastIcsSyncAt: listing.lastIcsSyncAt?.toISOString() || null,
      // Sync status is for admins only
      lastIcsSyncSummary: options.includePrivate ? listing.lastIcsSyncSummary : null,
      lastIcsSyncError: options.includePrivate ? listing.lastIcsSyncError : null,
      lastIcsSyncErrorAt: options.includePrivate ? listing.lastIcsSyncErrorAt?.toISOString() || null : null,
    }));

    return safeListings;
  } catch (error: unknown) {
    // Narrow down the type of error
    if (error instanceof Error) {
      throw new Error(error.message);
    }
    // If the error is not an instance of Error, throw a new error
    throw new Error('An unknown error occurred')
  }
}