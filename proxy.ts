import { withAuth, type NextRequestWithAuth } from "next-auth/middleware";
import type { NextFetchEvent } from "next/server";

const authProxy = withAuth({});

export function proxy(request: NextRequestWithAuth, event: NextFetchEvent) {
    return authProxy(request, event);
}

export const config = {
    matcher: [
        "/trips",
        "/reservations",
        "/requests",
        "/listings",
        "/favourites",
        "/cleaning",
        "/team",
        "/earnings",
    ]
}
