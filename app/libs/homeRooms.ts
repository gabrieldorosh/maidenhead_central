// Who sleeps where: the rooms a host lists for a home, set on the manage page
export const ROOM_KINDS = [
    { key: 'bedroom', label: 'Bedroom' },
    { key: 'bathroom', label: 'Bathroom or toilet' },
    { key: 'living', label: 'Living space' },
] as const;

export type RoomKind = (typeof ROOM_KINDS)[number]['key'];

export interface HomeRoom {
    kind: RoomKind | string; // stored as text
    name: string;
    details: string; // e.g. "King bed and bunk beds"
    optional: boolean; // not included in the price
}

export const MAX_ROOMS = 30;
export const MAX_ROOM_NAME = 40;
export const MAX_ROOM_DETAILS = 120;
export const MAX_ACCESS_NOTES = 1500;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Guests who don't get a made-up bed, or 0 when everyone does
export function sofaBedGuests(guestCount: number, madeUpBeds?: number | null): number {
    return madeUpBeds && madeUpBeds < guestCount ? guestCount - madeUpBeds : 0;
}

export function sleepsLabel(guestCount: number, madeUpBeds?: number | null): string {
    const extra = sofaBedGuests(guestCount, madeUpBeds);
    return extra ? `Sleeps ${madeUpBeds}, plus ${extra} on a sofa bed` : `Up to ${plural(guestCount, 'guest')}`;
}

export function bedroomsLabel(roomCount: number, rooms?: HomeRoom[] | null): string {
    const optional = (rooms ?? []).filter((room) => room.kind === 'bedroom' && room.optional).length;
    return `${plural(roomCount, 'bedroom')}${optional ? `, plus ${optional} optional` : ''}`;
}

type Result = { ok: true; rooms: HomeRoom[] } | { ok: false; error: string };

// Checks the list the manage page sends
export function validateRooms(input: unknown): Result {
    if (!Array.isArray(input)) return { ok: false, error: 'Rooms must be a list' };
    if (input.length > MAX_ROOMS) return { ok: false, error: `Up to ${MAX_ROOMS} rooms` };
    const rooms: HomeRoom[] = [];
    for (const raw of input) {
        const item = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const name = typeof item.name === 'string' ? item.name.trim() : '';
        const details = typeof item.details === 'string' ? item.details.trim() : '';
        if (!name || name.length > MAX_ROOM_NAME) return { ok: false, error: `Give each room a name of up to ${MAX_ROOM_NAME} characters` };
        if (details.length > MAX_ROOM_DETAILS) return { ok: false, error: `"${name}": keep what's in it to ${MAX_ROOM_DETAILS} characters` };
        if (!ROOM_KINDS.some(({ key }) => key === item.kind)) return { ok: false, error: `"${name}": choose what kind of room it is` };
        rooms.push({ kind: item.kind as RoomKind, name, details, optional: item.optional === true });
    }
    return { ok: true, rooms };
}

// Text the host writes with one point per line, with or without a dash
export const textLines = (text?: string | null) =>
    (text ?? '').split('\n').map((line) => line.trim().replace(/^[-*•]\s+/, '')).filter(Boolean);
