import { PiBathtubBold, PiBedBold, PiCouchBold } from 'react-icons/pi';

import { ListingExtra, extraPriceLabel } from '@/app/libs/extras';
import { HomeRoom, sofaBedGuests } from '@/app/libs/homeRooms';
import { formatPounds } from '@/app/libs/money';

interface RoomListProps {
    rooms?: HomeRoom[] | null;
    extras?: ListingExtra[] | null;
    guestCount: number;
    madeUpBeds?: number | null;
}

const icons: Record<string, typeof PiBedBold> = { bedroom: PiBedBold, bathroom: PiBathtubBold, living: PiCouchBold };
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

// Hidden until the host has listed the rooms
const RoomList: React.FC<RoomListProps> = ({ rooms, extras, guestCount, madeUpBeds }) => {
    if (!rooms?.length) return null;
    const sofaBed = sofaBedGuests(guestCount, madeUpBeds);

    return (
        <section aria-labelledby="rooms-heading">
            <h2 id="rooms-heading" className="text-xl font-bold text-ink">Beds and bathrooms</h2>
            {sofaBed > 0 && (
                <p className="mt-2 text-slate-700">
                    Beds are made up for {madeUpBeds} guests. The other {sofaBed === 1 ? 'one sleeps' : `${sofaBed} sleep`} on a sofa bed: please bring pillows and bedding for it.
                </p>
            )}
            <ul className="mt-3 grid gap-x-6 gap-y-4 sm:grid-cols-2">
                {rooms.map((room, index) => {
                    const Icon = icons[room.kind] ?? PiBedBold;
                    const extra = room.optional ? extras?.find(({ name }) => sameName(name, room.name)) : null;
                    return (
                        <li key={index} className="flex items-start gap-3">
                            <Icon size={22} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                            <div className="min-w-0">
                                <p className="font-semibold text-ink">{room.name}</p>
                                {room.details && <p className="text-slate-700">{room.details}</p>}
                                {room.optional && (
                                    <p className="text-sm text-slate-600">
                                        Not included in the price. {extra
                                            ? `Add it when you book: ${extra.price > 0 ? extraPriceLabel(extra, formatPounds) : 'free'}.`
                                            : 'Ask us if you would like to add it.'}
                                    </p>
                                )}
                            </div>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
};

export default RoomList;
