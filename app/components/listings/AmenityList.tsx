import { knownAmenities } from '@/app/libs/amenities';
import { AMENITY_ICONS } from './amenityIcons';

// Hidden until the host has ticked something
const AmenityList: React.FC<{ amenities?: string[] }> = ({ amenities }) => {
    const items = knownAmenities(amenities);
    if (items.length === 0) return null;

    return (
        <section aria-labelledby="amenities-heading">
            <h2 id="amenities-heading" className="text-xl font-bold text-ink">What this home has</h2>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                {items.map(({ key, label }) => {
                    const Icon = AMENITY_ICONS[key];
                    return (
                        <li key={key} className="flex items-center gap-3 text-slate-700">
                            <Icon size={22} className="shrink-0 text-primary" aria-hidden="true" />
                            {label}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
};

export default AmenityList;
