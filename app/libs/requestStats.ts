// Booking requests for the analytics page: how many arrive each month and how
// many are accepted. Pure, so it can be tested without a database.
import { ukDateKey } from './cleaningSchedule';

export interface StatsRequest {
    listingId: string;
    status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';
    paymentStatus: string | null; // set when a request is accepted, and kept if it's cancelled later
    createdAt: string | Date;
}

export interface RequestCounts {
    total: number;
    accepted: number; // including bookings cancelled later
    waiting: number;
    notAccepted: number; // declined, or cancelled before being accepted
}

export interface YearRequestStats {
    months: RequestCounts[]; // January to December, by the UK date the request was sent
    totals: RequestCounts;
    byHome: Record<string, RequestCounts>;
}

const noRequests = (): RequestCounts => ({ total: 0, accepted: 0, waiting: 0, notAccepted: 0 });

function outcome({ status, paymentStatus }: StatsRequest): 'accepted' | 'waiting' | 'notAccepted' {
    if (status === 'PENDING') return 'waiting';
    if (status === 'ACCEPTED' || (status === 'CANCELLED' && paymentStatus)) return 'accepted';
    return 'notAccepted';
}

/**
 * Months and totals count the homes in `listingIds`; `byHome` counts every
 * home, so they can be compared while one is picked.
 */
export function computeRequestStats(year: number, listingIds: string[], requests: StatsRequest[]): YearRequestStats {
    const homes = new Set(listingIds);
    const months = Array.from({ length: 12 }, noRequests);
    const totals = noRequests();
    const byHome: Record<string, RequestCounts> = {};

    for (const request of requests) {
        const sent = ukDateKey(new Date(request.createdAt));
        if (!sent.startsWith(`${year}-`)) continue;
        const counters = [byHome[request.listingId] ??= noRequests()];
        if (homes.has(request.listingId)) counters.push(months[Number(sent.slice(5, 7)) - 1], totals);
        for (const counts of counters) {
            counts.total++;
            counts[outcome(request)]++;
        }
    }

    return { months, totals, byHome };
}

// Share of answered requests that were accepted, 0-1. Null until one is answered.
export function acceptedShare({ accepted, notAccepted }: RequestCounts): number | null {
    const answered = accepted + notAccepted;
    return answered ? accepted / answered : null;
}
