export { default } from "next-auth/middleware";

export const config = {
    matcher: [
        "/trips",
        "/reservations",
        "/requests",
        "/listings",
        "/favourites",
        "/cleaning",
        "/team",
    ]
}