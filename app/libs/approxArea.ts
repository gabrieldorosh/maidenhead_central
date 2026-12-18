// Turns a home's postcode into an approximate area for the public map: a
// neighbourhood name and a point rounded to a ~500 m grid, so the map shows
// roughly where the home is without giving away the address.

export type ApproxArea = { areaName: string; areaLat: number; areaLng: number };

const UK_POSTCODE = /\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})\b/i;

export function extractPostcode(address: string | null | undefined): string | null {
    const match = address?.match(UK_POSTCODE);
    return match ? `${match[1]} ${match[2]}`.toUpperCase() : null;
}

const GRID = 0.005; // degrees: about 550 m north-south, 350 m east-west here
export const roundToGrid = (value: number) => Math.round(value / GRID) * GRID;

type PostcodesIoResult = {
    latitude?: number | null;
    longitude?: number | null;
    admin_ward?: string | null;
    parish?: string | null;
    admin_district?: string | null;
};

export function areaFromLookup(result: PostcodesIoResult): ApproxArea | null {
    if (typeof result.latitude !== 'number' || typeof result.longitude !== 'number') return null;
    const district = result.admin_district ?? '';
    const town = /maidenhead/i.test(district) ? 'Maidenhead' : district;
    const ward = (result.admin_ward ?? result.parish ?? '').replace(/\s*\(.*\)$/, '').trim();
    const areaName = [ward, town].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', ');
    if (!areaName) return null;
    return {
        areaName,
        areaLat: Number(roundToGrid(result.latitude).toFixed(3)),
        areaLng: Number(roundToGrid(result.longitude).toFixed(3)),
    };
}

/** Looks the postcode up on postcodes.io (free, no key). Returns null on any failure. */
export async function lookupArea(
    address: string | null | undefined,
    fetchImpl: typeof fetch = fetch
): Promise<ApproxArea | null> {
    const postcode = extractPostcode(address);
    if (!postcode) return null;
    try {
        const res = await fetchImpl(`https://api.postcodes.io/postcodes/${encodeURIComponent(postcode)}`, {
            signal: AbortSignal.timeout(4000),
        });
        if (!res.ok) return null;
        const body = (await res.json()) as { result?: PostcodesIoResult };
        return body.result ? areaFromLookup(body.result) : null;
    } catch {
        return null;
    }
}
