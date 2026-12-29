// What a home has, ticked by the host and listed on its page. Order here is the
// order guests see. Icons are in app/components/listings/amenityIcons.ts.
export const AMENITIES = [
    { key: 'wifi', label: 'Wi-Fi' },
    { key: 'parking', label: 'Free parking' },
    { key: 'kitchen', label: 'Kitchen' },
    { key: 'washing-machine', label: 'Washing machine' },
    { key: 'dryer', label: 'Tumble dryer' },
    { key: 'dishwasher', label: 'Dishwasher' },
    { key: 'coffee-machine', label: 'Coffee machine' },
    { key: 'tv', label: 'TV' },
    { key: 'desk', label: 'Space to work' },
    { key: 'garden', label: 'Garden' },
    { key: 'towels', label: 'Bed linen and towels' },
    { key: 'iron', label: 'Iron and board' },
    { key: 'hair-dryer', label: 'Hair dryer' },
    { key: 'ground-floor-bedroom', label: 'Ground-floor bedroom' },
    { key: 'smoke-alarm', label: 'Smoke alarm' },
    { key: 'carbon-monoxide-alarm', label: 'Carbon monoxide alarm' },
] as const;

export type AmenityKey = (typeof AMENITIES)[number]['key'];

// The known ones, once each and in our order. Skips anything unknown, such as
// one we've since dropped.
export function knownAmenities(keys: readonly unknown[] | null | undefined) {
    return AMENITIES.filter(({ key }) => keys?.includes(key));
}

// For saving: null when it isn't a list, or holds something that isn't on ours
export function validAmenities(value: unknown): AmenityKey[] | null {
    if (!Array.isArray(value)) return null;
    const known = knownAmenities(value).map(({ key }) => key);
    return value.every((key) => (known as unknown[]).includes(key)) ? known : null;
}
