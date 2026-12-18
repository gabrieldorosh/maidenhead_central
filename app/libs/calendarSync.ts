import axios from 'axios';
import { Prisma } from '@prisma/client';
import prisma from './prismadb';
import * as ical from 'node-ical';
import { assertAllowedIcsUrl } from './icsUrl';
import { DEMO_SYNC_OFF_MESSAGE, isDemoMode } from './demo';

import { extractFeedEvents, planSync } from './calendarSyncPlan';
import { RESERVATION_SOURCE, syncedReservationWhere } from './reservationSource';

export interface CalendarSyncOptions {
    icsUrl: string;
    listingId: string;
    forceResync?: boolean; // If true, delete all calendar reservations first
    // An extra feed (#43). Each feed only adds, changes and removes its own
    // reservations; without one, this is the listing's main feed.
    feedId?: string | null;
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

    const { icsUrl, listingId, forceResync = false, feedId = null } = options;
    const scope = feedReservationWhere(listingId, feedId);
    assertAllowedIcsUrl(icsUrl);

    try {
        const response = await axios.get(icsUrl, {
            timeout: 30000,
            responseType: 'text',
            headers: {
                'User-Agent': 'Calendar-Sync-Bot/1.0'
            }
        });
        const icsData = response.data as string;

        // An error page or empty body would parse as "no events" and wipe
        // every synced reservation, so refuse anything that isn't a calendar.
        if (typeof icsData !== 'string' || !icsData.includes('BEGIN:VCALENDAR')) {
            throw new Error('Response is not an iCalendar feed');
        }

        const listing = await prisma.listing.findUnique({ where: { id: listingId } });
        if (!listing) {
            throw new Error(`Listing with ID ${listingId} not found`);
        }

        const now = new Date();
        const windowStart = new Date(now.getTime() - PAST_WINDOW_DAYS * 24 * 60 * 60 * 1000);

        const events = extractFeedEvents(ical.sync.parseICS(icsData), windowStart);

        // Synced reservations that overlap the feed's window. Includes stays
        // in progress, so they are matched instead of imported again.
        const existing = forceResync ? [] : await prisma.reservation.findMany({
            where: { ...scope, endDate: { gte: windowStart } },
            select: { id: true, icalUid: true, startDate: true, endDate: true },
        });

        const plan = planSync(events, existing, now);

        // All writes in one transaction (#22), so a failure part-way leaves
        // the calendar as it was instead of half synced.
        const writes: Prisma.PrismaPromise<unknown>[] = [];

        if (forceResync) {
            writes.push(prisma.reservation.deleteMany({ where: scope }));
        }

        if (plan.create.length > 0) {
            writes.push(prisma.reservation.createMany({
                data: plan.create.map(event => ({
                    listingId,
                    userId: listing.userId,
                    startDate: event.startDate,
                    endDate: event.endDate,
                    totalPrice: 0,
                    source: RESERVATION_SOURCE.ICAL,
                    icalUid: event.uid,
                    ...(feedId ? { feedId } : {}),
                })),
            }));
        }

        writes.push(...plan.update.map(({ id, event }) =>
            prisma.reservation.update({
                where: { id },
                data: {
                    startDate: event.startDate,
                    endDate: event.endDate,
                    source: RESERVATION_SOURCE.ICAL,
                    icalUid: event.uid,
                },
            })
        ));

        if (plan.delete.length > 0) {
            writes.push(prisma.reservation.deleteMany({
                where: { id: { in: plan.delete } },
            }));
        }

        const results = writes.length > 0 ? await prisma.$transaction(writes) : [];
        const forceDeleted = forceResync ? (results[0] as { count: number }).count : 0;

        const created = plan.create.length;
        const updated = plan.update.length;
        const deleted = forceDeleted + plan.delete.length;

        return {
            success: true,
            created,
            updated,
            deleted,
            message: forceResync ?
                `Force resync completed: ${deleted} cleared, ${created} new reservations imported` :
                `Synced ${created} new, ${updated} updated, and ${deleted} deleted reservations`
        };
    } catch (error: unknown) {
        console.error(`Calendar sync failed for listing ${listingId}:`, error);
        throw new Error(`Calendar sync failed: ${error instanceof Error ? error.message : String(error)}`);
    }
}
