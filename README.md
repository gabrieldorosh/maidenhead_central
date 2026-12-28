# Maidenhead Central

A property management platform built with [Next.js 13](https://nextjs.org) and TypeScript. It allows for property listing, guest booking requests, reservation management, and automated calendar synchronisation with external platforms (AirBnB, Booking.com, Vrbo).

Currently in active development.

## Features

### Guest Experience
- **Booking Request System:** Guests can submit booking requests for selected dates with their contact information and custom messages
- **Smart Date Selection:** Interactive calendars with disable dates for existing reservations automatically synced with other platforms via external iCal feeds
- **Responsive Design:** Mobile-first UI with reusable components optimised for all devices.
- **User Authentication:** Support for Google and email-and-password sign-in

### Host Management:
- **Property Listing:** Create and manage property listings with photos, descriptions, and amenities
- **Listing Management:** Edit property details such as flexible pricings, minimum stays, guest capacity
- **Reservation Dashboard:** View and manage reservations
- **Email Notifications:** Automated emails for new booking requests with detailed guest information

### Calendar Integration
- **External Platform Synchronisation:** Automatically sync with AirBnB, Booking.com, Vrbo, and other platforms via iCal feeds
- **Conflict Prevention:** Smart date blocking to prevent double bookings

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for branches, pull requests, checks and releases.

## Demo site

A separate demo copy with sample data that never sends emails: see [docs/demo.md](docs/demo.md).

## Tech Stack

- **Frontend:** Next.js 13, React 18, TypeScript, TailwindCSS
- **Backend:** Next.js API Routes, Prisma ORM
- **Database:** MongoDB with Prisma
- **Authentication:** NextAuth.js (Google, credentials)
- **State Management:** Zustand for global state
- **Email Service:** Resend with custom React Email templates
- **File Upload:** Cloudinary integration for image storage
- **Calendar Sync:** iCal/ICS feed processing with `node-ical`
- **Maps:** React Leaflet for location display
- **Notifications:** React Hot Toast for user feedback

---

## Setup

### Prerequisites

- Node.js 20 or 22 (LTS) and npm
- Git
- A MongoDB database (MongoDB Atlas works). Use a separate database for development, not the live one.

### Steps

1. **Clone and install dependencies:**
    ```bash
    git clone https://github.com/gabrieldorosh/maidenhead_central.git
    cd maidenhead_central
    npm install
    ```
    `npm install` also runs `prisma generate` (via `postinstall`).

2. **Create your `.env` file:**
    ```bash
    cp .env.example .env
    ```
    Then fill in the values. Every variable is listed and explained in [`.env.example`](.env.example). Never commit `.env`.

3. **Push the Prisma schema to your database:**
    ```bash
    npx prisma db push
    ```
    This creates the collections and indexes. Point `DATABASE_URL` at your dev database first.

4. **Run the development server:**
    ```bash
    npm run dev
    ```
    Then open [http://localhost:3000](http://localhost:3000).

### Prisma Studio

To browse and edit the database in a GUI:

```bash
npx dotenv -e .env -- prisma studio
```

It opens at [http://localhost:5555](http://localhost:5555).

### Troubleshooting

**Prisma can't resolve a `mongodb+srv://` URL** (for example `os error 10051` on Windows, even though `nslookup` works): use the plain `mongodb://` form of the connection string instead. Look up the SRV and TXT records for your cluster:

```bash
nslookup -type=SRV _mongodb._tcp.<cluster>.mongodb.net
nslookup -type=TXT <cluster>.mongodb.net
```

Then build the URL from the hosts in the SRV answer and the options in the TXT answer (usually `authSource=admin&replicaSet=...`), and add `tls=true`:

```
DATABASE_URL="mongodb://<user>:<password>@<host1>:27017,<host2>:27017,<host3>:27017/<database>?tls=true&authSource=admin&replicaSet=<replica-set>&retryWrites=true&w=majority"
```

In Atlas you can also get this form from *Connect > Drivers* by choosing an older driver version.

**`git` reports "dubious ownership" on an external drive** (exFAT doesn't record file owners):

```bash
git config --global --add safe.directory <path-to-repo>
```

**The build fails with `Missing API key` from Resend:** `RESEND_API_KEY` must be set at build time. Any non-empty value works for a local build.

### Calendar Sync

The platform automatically synchronises reservations with external calendar feeds (AirBnB, Booking.com, Vrbo, etc.).

#### Configuration:

Each listing can have its own iCal URL configured on the property management page or in the database via the `icsUrl` field.

#### Manual Synchronisation:

Sync a specific listing's calendar:

```bash
curl -X POST http://localhost:3000/api/calendar/sync \
    -H 'Content-Type: application/json' \
    -d '{"listingId":"<LISTING_ID>","icsUrl":"https://example.com/calendar.ics"}'
```

#### Bulk Synchronisation:

Sync all listings with configured iCal URLs:

```bash
curl -X POST http://localhost:3000/api/calendar/sync-all
```

#### Automated Synchronisation with Cron:
For scheduled automation with authentication:

```bash
curl "http://localhost:3000/api/calendar/cron?token=<CRON_SECRET>"
```

## API Endpoints

### Booking Requests
- `POST /api/booking-request` - Submit a new booking request with guest information

### Calendar Management
- `POST /api/calendar/sync` - Sync specific listing calendar from iCal URL
- `POST /api/calendar/sync-all` - Sync all listing calendars with configured iCal URLs
- `GET /api/calendar/cron` - Automated sync endpoint for scheduled tasks (requires token)

### Property Management
- `GET /api/listings` - Fetch all listings with optional filtering
- `GET /api/listings/[id]` - Fetch specific listing details
- `POST /api/listings` - Create new listing (auth required)
- `PATCH /api/listings/[id]` - Update existing listing (owner authentication required)

### Reservation Management
- `POST /api/reservations` - Create new reservation (authentication required)
- `DELETE /api/reservations/[id]` - Cancel reservation (user or host authentication required)

### User Management
- `POST /api/register` - Register new user account
- Authentication handled via NextAuth.js endpoints

### Favourites
- `POST /api/favourites/[listingId]` - Toggle listing favourite status (authentication required)

## Cron Job Configuration

**Vercel (Recommended)**
Calendars are also checked when a guest sends a request, a host accepts one, or someone opens a home or the Bookings page, with a cool-down (`app/libs/calendarFreshness.ts`).

The project includes `vercel.json` with cron configuration that runs daily at 6 AM:

```json
{
  "crons": [
    {
      "path": "/api/calendar/cron", 
      "schedule": "0 6 * * *"
    }
  ]
}
```

The check-in job runs every 15 minutes and also checks Airbnb calendars, about every half hour. This needs Vercel Pro: Hobby only allows daily cron jobs, and refuses to deploy anything more frequent.

Make sure to set the `CRON_SECRET` environment variable in your Vercel project settings (Vercel Cron then sends it automatically).

**Alternative option:**

*External cron service*
Use services like cron-job.org or EasyCron:

```bash
# Add to crontab for every 6 hours
0 */6 * * * curl -f "https://yourdomain.com/api/calendar/cron?token=YOUR_SECRET_TOKEN"
```

Each event in the feed will be upserted as a reservation for the selected listing.

## Support

For support, questions, or contributions, please:

- Open an issue on [GitHub](https://github.com/gabrieldorosh/maidenhead_central)
- Contact me at [gabrieldorosh.com](https://gabrieldorosh.com)
