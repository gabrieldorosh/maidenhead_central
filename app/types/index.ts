import { Listing, Prisma, Reservation, User } from "@prisma/client";

export type SafeUser = Omit<
    User,
    "createdAt" | "updatedAt" | "emailVerified" | "hashedPassword" | "passwordChangedAt" | "knownDevices" | "cleanerPay"
> & {
    createdAt: string;
    updatedAt: string;
    emailVerified: string | null;
    isAdmin?: boolean;
    isCleaner?: boolean;
}

// What any visitor may see about a listing's host
export type PublicUser = Pick<SafeUser, "id" | "name" | "image">;

export type SafeListing = Omit<
    Listing,
    "createdAt" | "lastIcsSyncAt" | "lastIcsSyncErrorAt"
> & {
    createdAt: string;
    lastIcsSyncAt?: string | null;
    lastIcsSyncErrorAt?: string | null;
}

export type SafeReservation = Omit<
    Reservation,
    "createdAt" | "startDate" | "endDate" | "listing"
> & {
    createdAt: string;
    startDate: string;
    endDate: string;
    listing: Pick<SafeListing, "id" | "title" | "slug" | "imageSrc">;
}

// What a public page may know about a reservation
export type BookedDates = Pick<SafeReservation, "startDate" | "endDate">;

export type SearchQueryParams = {
    locationValue?: string;
    guestCount?: number;
    roomCount?: number;
    bathroomCount?: number;
    startDate?: string;
    endDate?: string;
    [key: string]: string | number | boolean | null | undefined | (string | number | boolean | null | undefined)[];
}

export type ReservationQuery = {
    userId?: string;
    listing?: Prisma.ListingWhereInput;
    endDate?: { gte?: Date; lt?: Date };
}

export type RangeFilter = {
    gte: number;
}

export type ReservationConflict = {
    endDate?: { gt: Date };
    startDate?: { lt: Date };
}

export type ListingQuery = {
    OR?: Prisma.ListingWhereInput[];
    category?: string;
    roomCount?: RangeFilter;
    guestCount?: RangeFilter;
    bathroomCount?: RangeFilter;
    locationValue?: string;
    NOT?: {
        reservations: {
            some: {
                OR: ReservationConflict[];
            };
        };
    };
}