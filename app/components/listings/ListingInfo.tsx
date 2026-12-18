'use client';

import dynamic from "next/dynamic";
import { minStayLabel } from "@/app/libs/dateRange";
import { IoBedOutline, IoMoonOutline, IoPeopleOutline, IoWaterOutline } from "react-icons/io5";

import { PublicUser } from "@/app/types";
import { PROPERTY_AREA, PROPERTY_AREA_LATLNG } from "@/app/libs/siteLocation";
import Avatar from "../Avatar";
import Markdown from "@/app/components/Markdown";
import { CANCELLATION_POLICY_LINES } from "@/app/libs/cancellation";

const Map = dynamic(() => import("../Map"), { ssr: false });

interface ListingInfoProps {
    user: PublicUser,
    description: string,
    guestCount: number,
    roomCount: number,
    bathroomCount: number,
    minStay: number,
    areaName?: string | null,
    areaLat?: number | null,
    areaLng?: number | null,
    stayRules?: StayRules | null,
}

// Public part of the check-in details, set in listing settings
export interface StayRules {
    houseRules: string | null;
    checkInTime: string | null;
    checkOutTime: string | null;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

const ListingInfo: React.FC<ListingInfoProps> = ({
    user,
    areaName,
    areaLat,
    areaLng,
    description,
    guestCount,
    roomCount,
    bathroomCount,
    minStay,
    stayRules,
}) => {
    const facts = [
        { icon: IoPeopleOutline, label: `Up to ${plural(guestCount, 'guest')}` },
        { icon: IoBedOutline, label: plural(roomCount, 'bedroom') },
        { icon: IoWaterOutline, label: plural(bathroomCount, 'bathroom') },
        { icon: IoMoonOutline, label: minStayLabel(minStay) },
    ];

    return (
        <div className="col-span-4 flex flex-col gap-8">
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {facts.map(({ icon: Icon, label }) => (
                    <li key={label} className="flex flex-col gap-2 rounded-2xl bg-band p-4">
                        <Icon size={22} className="text-primary" aria-hidden="true" />
                        <span className="font-semibold text-ink">{label}</span>
                    </li>
                ))}
            </ul>

            <section aria-labelledby="about-heading">
                <h2 id="about-heading" className="text-xl font-bold text-ink">About this home</h2>
                <Markdown className="mt-2 text-[1.05rem] leading-relaxed text-slate-700">{description}</Markdown>
            </section>

            {(stayRules?.houseRules || stayRules?.checkInTime || stayRules?.checkOutTime) && (
                <section aria-labelledby="rules-heading">
                    <h2 id="rules-heading" className="text-xl font-bold text-ink">House rules</h2>
                    {(stayRules.checkInTime || stayRules.checkOutTime) && (
                        <p className="mt-2 font-semibold text-ink">
                            {[stayRules.checkInTime && `Check in after ${stayRules.checkInTime}`, stayRules.checkOutTime && `check out before ${stayRules.checkOutTime}`]
                                .filter(Boolean).join(', ').replace(/^c/, 'C')}
                        </p>
                    )}
                    {stayRules.houseRules && (
                        <p className="mt-2 whitespace-pre-line leading-relaxed text-slate-700">{stayRules.houseRules}</p>
                    )}
                </section>
            )}

            <section aria-labelledby="cancel-heading">
                <h2 id="cancel-heading" className="text-xl font-bold text-ink">Cancellation policy</h2>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-700">
                    {CANCELLATION_POLICY_LINES.map((line) => <li key={line}>{line}</li>)}
                </ul>
            </section>

            <section className="flex items-center gap-4 rounded-2xl border border-line p-5">
                <Avatar large src={user?.image} name={user?.name} />
                <div>
                    <p className="font-bold text-ink">Hosted by {user?.name}</p>
                    <p className="text-sm text-slate-600">A local, family-run host. We reply to every booking request by email.</p>
                </div>
            </section>

            <section aria-labelledby="where-heading">
                <h2 id="where-heading" className="text-xl font-bold text-ink">Where you&apos;ll be</h2>
                <p className="mt-1 text-slate-600">{areaName ?? PROPERTY_AREA}. The map shows the area roughly; the exact address comes in your check-in email, 30 minutes before check-in.</p>
                <div className="mt-3 overflow-hidden rounded-2xl border border-line">
                    {typeof areaLat === 'number' && typeof areaLng === 'number'
                        ? <Map center={[areaLat, areaLng]} zoom={14} radius={600} />
                        : <Map center={PROPERTY_AREA_LATLNG} zoom={13} radius={2500} />}
                </div>
            </section>
        </div>
    );
}

export default ListingInfo;
