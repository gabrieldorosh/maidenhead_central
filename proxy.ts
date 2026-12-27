import { withAuth, type NextRequestWithAuth } from "next-auth/middleware";
import { NextResponse, type NextFetchEvent } from "next/server";

import { hasDemoPassword, isOpenPath } from "./app/libs/demoPassword";

// Signed-out visitors go to /login, which opens the log-in dialog and returns them here
const authProxy = withAuth({ pages: { signIn: "/login" } });

const SIGNED_IN_PATHS = [
    "/trips",
    "/reservations",
    "/requests",
    "/listings",
    "/favourites",
    "/cleaning",
    "/team",
    "/earnings",
    "/insights",
];

export function proxy(request: NextRequestWithAuth, event: NextFetchEvent) {
    const { pathname } = request.nextUrl;

    // Demo site only: one password for every page (#88)
    const demoPassword = process.env.DEMO_SITE_PASSWORD?.trim();
    if (demoPassword && !isOpenPath(pathname) && !hasDemoPassword(request.headers.get("authorization"), demoPassword)) {
        return new NextResponse("Password required", {
            status: 401,
            headers: { "WWW-Authenticate": 'Basic realm="Maidenhead Central demo", charset="UTF-8"' },
        });
    }

    if (SIGNED_IN_PATHS.includes(pathname)) {
        return authProxy(request, event);
    }
    return NextResponse.next();
}

export const config = {
    // Every page and API route; not Next's own files or files in public/
    matcher: ["/((?!_next/static|_next/image|.*\\.[a-zA-Z0-9]+$).*)"],
};
