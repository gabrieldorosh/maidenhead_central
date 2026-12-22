import prisma from './prismadb';

type CodeRequest = { id: string; listingId: string; startDate: Date; doorCodeEncrypted?: string | null };

export interface EffectiveDoorCode {
    encrypted: string | null;
    // True when this booking has no code of its own and the last guest's is used
    fromPrevious: boolean;
}

/**
 * The code that opens the lockbox for a booking: its own, or else the one from
 * the last stay before it at the same home, because the lockbox hasn't been
 * changed since. Codes set ahead for later stays are never used.
 */
export async function effectiveDoorCode(request: CodeRequest): Promise<EffectiveDoorCode> {
    if (request.doorCodeEncrypted) return { encrypted: request.doorCodeEncrypted, fromPrevious: false };
    const previous = await prisma.bookingRequest.findFirst({
        where: {
            listingId: request.listingId,
            status: 'ACCEPTED',
            startDate: { lt: request.startDate },
            doorCodeEncrypted: { not: null },
        },
        orderBy: { startDate: 'desc' },
        select: { doorCodeEncrypted: true },
    });
    return { encrypted: previous?.doorCodeEncrypted ?? null, fromPrevious: !!previous?.doorCodeEncrypted };
}
