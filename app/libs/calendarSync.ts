import axios from 'axios';
import { Prisma } from '@prisma/client';
import prisma from './prismadb';
import * as ical from 'node-ical';
import { assertAllowedIcsUrl } from './icsUrl';
import { escapeHtml, formatUkDate } from './bookingRules';
import { notifyHosts } from './notifyHosts';
import { siteUrl } from './siteUrl';
import { DEMO_SYNC_OFF_MESSAGE, isDemoMode } from './demo';

import { dropEchoes, extractFeedEvents, FeedEvent, planSync } from './calendarSyncPlan';
import { notSyncedReservationWhere, RESERVATION_SOURCE, syncedReservationWhere } from './reservationSource';

export interface CalendarSyncOptions {
    icsUrl: string;
    listingId: string;
    forceResync?: boolean; // If true, delete all calendar reservations first
    // An extra feed (#43). Each feed only adds, changes and removes its own
    // reservations; without one, this is the listing's main feed.
    feedId?: string | null;
    // Believe a calendar with nothing in it (a host pressing Sync now)
    allowEmpty?: boolean;
    timeoutMs?: number;
}

export const EMPTY_FEED_MESSAGE = 'The calendar came back empty, so the dates already imported were kept. If it really is empty, press Sync now';

const HALF_DAY_MS = 12 * 60 * 60 * 1000;

// Same slack as overlappingReservations: a check-out day can be the next check-in day
function overlaps(a: { startDate: Date; endDate: Date }, b: { startDate: Date; endDate: Date }): boolean {
    return a.startDate.getTime() < b.endDate.getTime() - HALF_DAY_MS && a.endDate.getTime() > b.startDate.getTime() + HALF_DAY_MS;
}

// Another write on the same listing at the same moment (P2034): try again
async function withRetry<T>(work: () => Promise<T>, attempts = 3): Promise<T> {
    for (let attempt = 1; ; attempt++) {
        try {
            return await work();
        } catch (error) {
            if ((error as { code?: string })?.code !== 'P2034' || attempt >= attempts) throw error;
            await new Promise((resolve) => setTimeout(resolve, 100 * attempt));
        }
    }
}

async function notifyDoubleBooking(listing: { title: string }, clashes: FeedEvent[]) {
    await notifyHosts(
        `Double booking: ${listing.title}`,
        `<p><strong>${escapeHtml(listing.title)}</strong> has been booked on another site for dates that are already booked on this website:</p><ul>${
            clashes.map((c) => `<li>${escapeHtml(formatUkDate(c.startDate))} to ${escapeHtml(formatUkDate(c.endDate))}</li>`).join('')
        }</ul><p>Both bookings still stand. Decide which guest to keep and contact the other one as soon as you can.</p><p><a href="${siteUrl()}/bookings">Open bookings</a></p>`
    );
}

// Synced reservations that belong to one feed of a listing
export function feedReservationWhere(listingId: string, feedId?: string | null): Prisma.ReservationWhereInput {
    return {
        listingId,
        AND: [
            syncedReservationWhere,
            feedId
                ? { feedId }
                // The main feed: no feedId (null, or missing on older reservations)
                : { OR: [{ feedId: null }, { feedId: { isSet: false } }] },
        ],
    };
}

const PAST_WINDOW_DAYS = 30;

export default async function calendarSync(options: CalendarSyncOptions) {
    // The demo never fetches real Airbnb calendars (#88)
    if (isDemoMode()) throw new Error(DEMO_SYNC_OFF_MESSAGE);

    const { icsUrl, listingId, forceResync = false, feedId = null, allowEmpty = false, timeoutMs = 30000 } = options;
    const scope = feedReservationWhere(listingId, feedId);
    assertAllowedIcsUrl(icsUrl);

    try {
        const response = await axios.get(icsUrl, {
            timeout: timeoutMs,
            responseType: 'text',
            // Followed only to another calendar site, and never a huge file
            maxRedirects: 3,
            beforeRedirect: (options) => assertAllowedIcsUrl(options.href),
            maxContentLength: 5 * 1024 * 1024,
            headers: {
                'User-Agent': 'Calendar-Sync-Bot/1.0'
            }
        });
        const icsData = response.data as string;

        // An error page or empty body would parse as "no events" and wipe
        // every synced reservation, so refuse anything that isn't a calendar.
        // One cut off part-way would look like cancelled bookings.
        if (typeof icsData !== 'string' || !icsData.includes('BEGIN:VCALENDAR') || !icsData.includes('END:VCALENDAR')) {
            throw new Error('Response is not an iCalendar feed');
        }

        const listing = await prisma.listing.findUnique({ where: { id: listingId } });
        if (!listing) {
            throw new Error(`Listing with ID ${listingId} not found`);
        }

        const now = new Date();
        const windowStart = new Date(now.getTime() - PAST_WINDOW_DAYS * 24 * 60 * 60 * 1000);

        const events = extractFeedEvents(ical.sync.parseICS(icsData), windowStart);

        // An empty calendar is far more likely to be Airbnb's mistake than every
        // booking being cancelled, and believing it would reopen all the dates.
        if (events.length === 0 && !allowEmpty && !forceResync) {
            const upcoming = await prisma.reservation.count({ where: { ...scope, endDate: { gte: now } } });
            if (upcoming > 0) throw new Error(EMPTY_FEED_MESSAGE);
        }

        // Everything in one transaction (#22), so a failure part-way leaves the
        // calendar as it was. Touching the listing first makes two syncs, or a
        // sync and an accepted request, take turns instead of missing each other.
        const { plan, forceDeleted, clashes } = await withRetry(() => prisma.$transaction(async (tx) => {
            await tx.listing.update({ where: { id: listingId }, data: { bookingLockedAt: new Date() }, select: { id: true } });

            // Synced reservations that overlap the feed's window. Includes stays
            // in progress, so they are matched instead of imported again.
            const existing = forceResync ? [] : await tx.reservation.findMany({
                where: { ...scope, endDate: { gte: windowStart } },
                select: { id: true, icalUid: true, startDate: true, endDate: true, isBlock: true },
            });
            // This site's own bookings and blocked dates
            const own = await tx.reservation.findMany({
                where: { listingId, endDate: { gte: windowStart }, ...notSyncedReservationWhere },
                select: { startDate: true, endDate: true, source: true },
            });

            const plan = planSync(dropEchoes(events, own), existing, now);

            const forceDeleted = forceResync ? (await tx.reservation.deleteMany({ where: scope })).count : 0;

            if (plan.create.length > 0) {
                await tx.reservation.createMany({
                    data: plan.create.map(event => ({
                        listingId,
                        userId: listing.userId,
                        startDate: event.startDate,
                        endDate: event.endDate,
                        totalPrice: 0,
                        source: RESERVATION_SOURCE.ICAL,
                        icalUid: event.uid,
                        isBlock: event.isBlock,
                        ...(feedId ? { feedId } : {}),
                    })),
                });
            }

            for (const { id, event } of plan.update) {
                await tx.reservation.update({
                    where: { id },
                    data: {
                        startDate: event.startDate,
                        endDate: event.endDate,
                        source: RESERVATION_SOURCE.ICAL,
                        icalUid: event.uid,
                        isBlock: event.isBlock,
                    },
                });
            }

            if (plan.delete.length > 0) {
                await tx.reservation.deleteMany({ where: { id: { in: plan.delete } } });
            }

            // New or moved stays that overlap a booking taken here
            const stays = own.filter((r) => r.source !== RESERVATION_SOURCE.BLOCKED);
            const clashes = [...plan.create, ...plan.update.map(({ event }) => event)].filter((event) =>
                !event.isBlock && event.endDate >= now && stays.some((r) => overlaps(event, r)));

            return { plan, forceDeleted, clashes };
        }, { timeout: 20_000, maxWait: 10_000 }));

        if (clashes.length > 0) await notifyDoubleBooking(listing, clashes);

        const created = plan.create.length;
        const updated = plan.update.length;
        const deleted = forceDeleted + plan.delete.length;

        return {
            success: true,
            created,
            updated,
            deleted,
            clashes: clashes.length,
            message: forceResync ?
                `Force resync completed: ${deleted} cleared, ${created} new reservations imported` :
                `Synced ${created} new, ${updated} updated, and ${deleted} deleted reservations`
        };
    } catch (error: unknown) {
        console.error(`Calendar sync failed for listing ${listingId}:`, error);
        throw new Error(`Calendar sync failed: ${error instanceof Error ? error.message : String(error)}`);
    }
}
