import { withAuth, type NextRequestWithAuth } from "next-auth/middleware";
import type { NextFetchEvent } from "next/server";

// Signed-out visitors go to /login, which opens the log-in dialog and returns them here
const authProxy = withAuth({ pages: { signIn: "/login" } });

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
