// Features that are switched off but kept so they can come back.
//
// Saved homes (favourites): archived Dec 2026. With only a handful of homes
// there's nothing to shortlist. The heart button, the page and the API are
// off; User.favouriteIds stays in the database so nothing is lost.
export const FAVOURITES_ENABLED = false;

// Tags on home photos, such as "Most popular": taken off Dec 2026, as nothing
// on the site backed them up. Hides them and the box hosts type them in;
// Listing.badge stays in the database.
export const BADGES_ENABLED = false;
