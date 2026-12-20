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
- **Optional password.** Set `DEMO_SITE_PASSWORD` and the browser asks for
  it once before showing any page (any user name works). Scheduled jobs still
  get through, because they check `CRON_SECRET` themselves. Photos in
  `public/` aren't covered.

On the live site none of this is active: the banner renders nothing,
`/demo/emails` is a 404 and `/api/demo/reset` returns 404 (the nightly cron
call on the live site does nothing).

## Safety

The reset wipes the database it is pointed at, so it refuses unless all of
these hold: `DEMO_MODE` is `true`, none of the real homes' ids are in the
database, and the database is empty or already has the demo host account.
Give the demo its own database user that can only reach the demo database.

## Setting it up (step by step)

The demo lives at **https://demo.maidenheadcentral.com**. You need about 20
minutes and four things: a demo database, its tables, a second Vercel project
and a DNS record. Menu names were right in December 2026; if a button has
moved, look for the same words nearby.

### 1. Create the demo database user in Atlas

You don't create the database itself: MongoDB makes `maidenhead_demo` the
first time something is saved to it (step 2 does that). You only make a user
that can reach that one database and nothing else, so the demo can never
touch the live data.

1. Sign in at https://cloud.mongodb.com and open the project with the live
   cluster.
2. In the left sidebar, under **Security**, click
   **Database & Network Access**.
3. Click **Add New Database User**.
4. Leave **Password** selected. Username: `demo`. Click
   **Autogenerate Secure Password**, then **Copy**, and save the password in
   your password manager.
5. Under **Database User Privileges**, expand **Specific Privileges**, then
   click **Add Specific Privilege**. Choose **readWrite**, and in the
   **Database** box type `maidenhead_demo`. Leave **Collection** empty.
   Don't pick a built-in role such as "Read and write to any database": that
   would let the demo reach the live data.
6. Click **Add User**.
7. Still on that page, open the **IP Access List** tab and check there is an
   entry for `0.0.0.0/0`. Vercel needs it, and the live site already uses it,
   so it is probably there already.

### 2. Build the demo connection string and create the tables

Start from the `DATABASE_URL` in your local `.env` (the plain `mongodb://`
form that works on your PC) and change three things:

- the user name before the `:` to `demo`
- the password between `:` and `@` to the demo password (if it contains
  symbols such as `@`, `/` or `:`, autogenerate again until it is letters and
  numbers only)
- the database name after the last `/` (before the `?`) to `maidenhead_demo`

It looks like this, all on one line:

```
mongodb://demo:<password>@<host-1>:27017,<host-2>:27017,<host-3>:27017/maidenhead_demo?ssl=true&replicaSet=<name>&authSource=admin&retryWrites=true&w=majority
```

Then, in the project folder on your PC, in PowerShell:

```
$env:DATABASE_URL="<the demo connection string>"
npx prisma db push
Remove-Item Env:DATABASE_URL
```

It should end with "Your database is now in sync with your Prisma schema".
"not authorized" means the user's privilege or database name is wrong.

### 3. Create the demo project in Vercel

1. In Vercel, click **Add New...** > **Project**, find
   `maidenhead_central` and click **Import**.
2. Project name: `maidenhead-central-demo`. Leave the framework and build
   settings as they are.
3. Open **Environment Variables** and add each of these (Key, then Value):

   | Key | Value |
   | --- | --- |
   | `DEMO_MODE` | `true` |
   | `DATABASE_URL` | the demo connection string from step 2 (never the live one) |
   | `NEXTAUTH_SECRET` | a new random value |
   | `NEXTAUTH_URL` | `https://demo.maidenheadcentral.com` |
   | `NEXT_PUBLIC_SITE_URL` | `https://demo.maidenheadcentral.com` |
   | `RESEND_API_KEY` | `re_demo_placeholder` (the build needs a value; never the real key) |
   | `EMAIL_FROM_ADDRESS` | `demo@demo.maidenhead.test` |
   | `EMAIL_FROM_NAME` | `Maidenhead Central (demo)` |
   | `DOOR_CODE_SECRET` | a new random value |
   | `CRON_SECRET` | a new random value (not the live one) |
   | `BANK_ACCOUNT_NAME` | `Demo Account` |
   | `BANK_SORT_CODE` | `00-00-00` |
   | `BANK_ACCOUNT_NUMBER` | `12345678` |
   | `DEMO_SITE_PASSWORD` | optional: a password visitors must enter to see the demo |
   | `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | optional, same as live, so photo uploads work |
   | `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` | optional, same as live |

   For a random value, run `openssl rand -base64 32` in Git Bash, or use your
   password manager's generator (32+ characters). Leave out `ADMIN_EMAILS`,
   Google sign-in, `ALERT_EMAILS` and real bank details.
4. Click **Deploy**. When it finishes, open the `...vercel.app` address it
   shows: you should see the yellow Demo banner and three homes (the first
   visit fills in the sample data).

### 4. Point demo.maidenheadcentral.com at it

1. In the demo project, go to **Settings** > **Domains** and click
   **Add Existing**. Enter `demo.maidenheadcentral.com` and add it to
   Production.
2. Vercel then shows a **CNAME** record. Copy its value exactly: each project
   gets its own, something like `d1d4fc829fe7bc7c.vercel-dns-017.com`.
3. In IONOS, open **Domains & SSL**, choose `maidenheadcentral.com`, open
   **DNS** and click **Add record** > **CNAME**. Host name: `demo`. Points
   to: the value you copied. Save.
4. This adds a new name and doesn't touch the existing records (email, `www`,
   the main site). After a few minutes, up to an hour, Vercel's Domains page
   shows the domain as valid and issues the HTTPS certificate itself.

If Vercel asks for a **TXT** record at `_vercel` to verify the domain, add
that in IONOS the same way (type TXT, host name `_vercel`).

## Running it locally

Point `DATABASE_URL` at a local or throwaway database, set `DEMO_MODE=true`
plus the variables above, run `npx prisma db push`, then `npm run dev`.
