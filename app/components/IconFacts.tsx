import type { IconType } from "react-icons";
import { PiBathtub, PiBed, PiMoon, PiUsers } from "react-icons/pi";

import { minStayLabel } from "@/app/libs/dateRange";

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

// A short row of icon + number facts separated by dots, as on the home cards
const IconFacts: React.FC<IconFactsProps> = ({ facts, className = '', iconClassName = 'text-primary' }) => (
    <ul className={`flex flex-wrap items-center gap-x-1.5 gap-y-1 ${className}`}>
        {facts.map(({ icon: Icon, value, label }, index) => (
            <li key={label} title={label} className="inline-flex items-center gap-1.5">
                {index > 0 && <span aria-hidden="true" className="text-slate-400">·</span>}
                <Icon aria-hidden="true" className={`h-4 w-4 shrink-0 ${iconClassName}`} />
                <span aria-hidden="true">{value}</span>
                <span className="sr-only">{label}</span>
            </li>
        ))}
    </ul>
);

export default IconFacts;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Guests, bedrooms, bathrooms and (optionally) minimum stay for a home
export function homeFacts(
    home: { guestCount: number; roomCount: number; bathroomCount: number; minStay?: number | null },
    { minStay = true }: { minStay?: boolean } = {},
): IconFact[] {
    return [
        { icon: PiUsers, value: home.guestCount, label: `Up to ${plural(home.guestCount, 'guest')}` },
        { icon: PiBed, value: home.roomCount, label: plural(home.roomCount, 'bedroom') },
        { icon: PiBathtub, value: home.bathroomCount, label: plural(home.bathroomCount, 'bathroom') },
        ...(minStay && home.minStay ? [{ icon: PiMoon, value: `${home.minStay}+`, label: minStayLabel(home.minStay) }] : []),
    ];
}
