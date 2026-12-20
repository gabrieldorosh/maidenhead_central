// Shown under "Hosted by" when the host hasn't written their own line
export const DEFAULT_HOST_BIO = 'A local, family-run host. We reply to every booking request by email.';

interface HostFields {
    hostName?: string | null;
    hostImage?: string | null;
    hostBio?: string | null;
    user?: { name?: string | null; image?: string | null } | null;
}

// The host guests see: the listing's own host details, else the account's
export function listingHost(listing: HostFields) {
    return {
        name: listing.hostName?.trim() || listing.user?.name || null,
        image: listing.hostImage || listing.user?.image || null,
        bio: listing.hostBio?.trim() || DEFAULT_HOST_BIO,
    };
}
