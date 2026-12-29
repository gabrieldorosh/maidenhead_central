import { Listing, Reservation, User } from "@prisma/client";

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
