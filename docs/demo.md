# Demo site

A separate copy of the site for trying everything safely (#88): booking as a
guest, accepting requests, payments, door codes and the cleaning schedule. It
runs the same code as the live site, in its own Vercel project with its own
database, with `DEMO_MODE=true`.

## What demo mode changes

- **No emails are sent.** Every email is saved instead and shown at
  `/demo/emails` (the "demo inbox"). Resend is never called.
- **A "Demo" banner on every page** with one-tap sign-in as the host (admin),
  a cleaner or a guest. All three use the password `try-the-demo`.
- **Sample data.** Three homes with photos, booking requests in every state
  (pending, awaiting payment, paid with a door code, declined, cancelled),
  Airbnb-style bookings and blocked dates. An empty database fills itself on
  the first visit.
- **Resets every night** at 03:00 UTC (Vercel Cron calls `/api/demo/reset`),
  and the demo host has a "Reset demo" button on the banner.
- **No Airbnb calendar sync or export.** Syncing shows an error and the iCal
  export returns 404.
- **Hidden from search engines** (`noindex`).

On the live site none of this is active: the banner renders nothing,
`/demo/emails` is a 404 and `/api/demo/reset` returns 404 (the nightly cron
call on the live site does nothing).

## Safety

The reset wipes the database it is pointed at, so it refuses unless all of
these hold: `DEMO_MODE` is `true`, none of the real homes' ids are in the
database, and the database is empty or already has the demo host account.
Give the demo its own database user that can only reach the demo database.

## Setting it up

1. **Database (MongoDB Atlas).** In the live cluster (or a new free one), add
   a database user under *Database Access*, e.g. `demo`, with the built-in
   role **readWrite** on database **`maidenhead_demo`** only. Its connection
   string is the live one with that user, password and database name.
2. **Create the collections and indexes** from your PC:
   `DATABASE_URL="<demo connection string>" npx prisma db push`
3. **Vercel project.** *Add New > Project*, import this repository again and
   name it e.g. `maidenhead-central-demo`. Add these environment variables:

   | Name | Value |
   | --- | --- |
   | `DEMO_MODE` | `true` |
   | `DATABASE_URL` | the demo connection string (never the live one) |
   | `NEXTAUTH_SECRET` | a new random value (`openssl rand -base64 32`) |
   | `NEXTAUTH_URL` | the demo's URL, e.g. `https://maidenhead-central-demo.vercel.app` |
   | `NEXT_PUBLIC_SITE_URL` | the same URL |
   | `RESEND_API_KEY` | `re_demo_placeholder` (the build needs a value; never the real key) |
   | `EMAIL_FROM_ADDRESS` | `demo@demo.maidenhead.test` |
   | `EMAIL_FROM_NAME` | `Maidenhead Central (demo)` |
   | `DOOR_CODE_SECRET` | a new random value |
   | `CRON_SECRET` | a new random value |
   | `BANK_ACCOUNT_NAME` / `BANK_SORT_CODE` / `BANK_ACCOUNT_NUMBER` | `Demo Account` / `00-00-00` / `12345678` |
   | `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` / `..._UPLOAD_PRESET` | optional, same as live, for photo uploads |

   Leave out `ADMIN_EMAILS`, Google and GitHub sign-in, `ALERT_EMAILS` and any
   real bank details.
4. **Deploy** and open the site. The first visit fills the sample data.

## Running it locally

Point `DATABASE_URL` at a local or throwaway database, set `DEMO_MODE=true`
plus the variables above, run `npx prisma db push`, then `npm run dev`.
