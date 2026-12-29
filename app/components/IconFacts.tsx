import type { IconType } from "react-icons";
import { PiBathtubBold, PiBedBold, PiMoon, PiMoonBold, PiUsers, PiUsersBold } from "react-icons/pi";

import { minStayLabel } from "@/app/libs/dateRange";
import { plural } from "@/app/libs/plural";

export interface IconFact {
    icon: IconType;
    value: React.ReactNode; // what shows beside the icon, e.g. 16
    label: string;          // what it means in words, for screen readers and hover, e.g. "Up to 16 guests"
}

interface IconFactsProps {
    facts: IconFact[];
    className?: string;
    iconClassName?: string;
}

// A short row of bold icon + number facts separated by dots, as on the home cards
const IconFacts: React.FC<IconFactsProps> = ({ facts, className = '', iconClassName = 'text-primary' }) => (
    <ul className={`flex flex-wrap items-center gap-x-2 gap-y-1 ${className}`}>
        {facts.map(({ icon: Icon, value, label }, index) => (
            <li key={label} title={label} className="inline-flex items-center gap-2">
                {index > 0 && <span aria-hidden="true" className="text-slate-300">·</span>}
                <span aria-hidden="true" className="inline-flex items-center gap-1">
                    <Icon className={`h-4 w-4 shrink-0 ${iconClassName}`} />
                    {value}
                </span>
                <span className="sr-only">{label}</span>
            </li>
        ))}
    </ul>
);

export default IconFacts;

// Guests, bedrooms, bathrooms and (optionally) minimum stay for a home
export function homeFacts(
    home: { guestCount: number; roomCount: number; bathroomCount: number; minStay?: number | null },
    { minStay = true }: { minStay?: boolean } = {},
): IconFact[] {
    return [
        { icon: PiUsersBold, value: home.guestCount, label: `Up to ${plural(home.guestCount, 'guest')}` },
        { icon: PiBedBold, value: home.roomCount, label: plural(home.roomCount, 'bedroom') },
        { icon: PiBathtubBold, value: home.bathroomCount, label: plural(home.bathroomCount, 'bathroom') },
        ...(minStay && home.minStay ? [{ icon: PiMoonBold, value: `${home.minStay}+`, label: minStayLabel(home.minStay) }] : []),
    ];
}

/** Nights and guests for one stay */
export const stayFacts = (nights: number, guests?: number | null): IconFact[] => [
    { icon: PiMoon, value: nights, label: plural(nights, 'night') },
    ...(guests ? [{ icon: PiUsers, value: guests, label: plural(guests, 'guest') }] : []),
];
