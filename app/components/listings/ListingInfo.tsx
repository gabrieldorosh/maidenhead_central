'use client';

import dynamic from "next/dynamic";
import { minStayLabel } from "@/app/libs/dateRange";
import { PiBathtubBold, PiBedBold, PiFileTextBold, PiMoonBold, PiUsersBold } from "react-icons/pi";

import { PROPERTY_AREA, PROPERTY_AREA_LATLNG } from "@/app/libs/siteLocation";
import Avatar from "../Avatar";
import Markdown from "@/app/components/Markdown";
import CancellationPolicyBox from "./CancellationPolicyBox";
import AmenityList from "./AmenityList";
import InfoDialogBox from "./InfoDialogBox";
import ReviewList from "./ReviewList";
import { PublicReview } from "@/app/libs/reviews";

const Map = dynamic(() => import("../Map"), { ssr: false });

interface ListingInfoProps {
    host: { name: string | null; image: string | null; bio: string },
    description: string,
    guestCount: number,
    roomCount: number,
    bathroomCount: number,
    minStay: number,
    amenities?: string[],
    areaName?: string | null,
    areaLat?: number | null,
    areaLng?: number | null,
    stayRules?: StayRules | null,
    reviews?: PublicReview[],
}

// Public part of the check-in details, set in listing settings
export interface StayRules {
    houseRules: string | null;
    checkInTime: string | null;
    checkOutTime: string | null;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

const ListingInfo: React.FC<ListingInfoProps> = ({
    host,
    areaName,
    areaLat,
    areaLng,
    description,
    guestCount,
    roomCount,
    bathroomCount,
    minStay,
    amenities,
    stayRules,
    reviews = [],
}) => {
    const facts = [
        { icon: PiUsersBold, label: `Up to ${plural(guestCount, 'guest')}` },
        { icon: PiBedBold, label: plural(roomCount, 'bedroom') },
        { icon: PiBathtubBold, label: plural(bathroomCount, 'bathroom') },
        { icon: PiMoonBold, label: minStayLabel(minStay) },
    ];

    const timesLine = [stayRules?.checkInTime && `Check in after ${stayRules.checkInTime}`, stayRules?.checkOutTime && `check out before ${stayRules.checkOutTime}`]
        .filter(Boolean).join(', ').replace(/^c/, 'C');
    const firstRule = stayRules?.houseRules?.split('\n').find((line) => line.trim())?.trim() ?? '';
    const hasRules = Boolean(timesLine || firstRule);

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

            <AmenityList amenities={amenities} />

            <section aria-label="House rules and cancellation" className="grid gap-3 sm:grid-cols-2">
                {hasRules && (
                    <InfoDialogBox id="house-rules" icon={PiFileTextBold} title="House rules" summary={timesLine || firstRule}>
                        {timesLine && <p className="mt-3 font-semibold text-ink">{timesLine}</p>}
                        {stayRules?.houseRules && (
                            <p className="mt-3 whitespace-pre-line leading-relaxed text-slate-700">{stayRules.houseRules}</p>
                        )}
                    </InfoDialogBox>
                )}
                <CancellationPolicyBox />
            </section>

            <ReviewList reviews={reviews} />

            <section className="flex items-center gap-4 rounded-2xl border border-line p-5">
                <Avatar large src={host.image} name={host.name} />
                <div>
                    <p className="font-bold text-ink">Hosted by {host.name}</p>
                    <p className="text-sm text-slate-600">{host.bio}</p>
                </div>
            </section>

            <section aria-labelledby="where-heading">
                <h2 id="where-heading" className="text-xl font-bold text-ink">Where you&apos;ll be</h2>
                <p className="mt-1 text-slate-600">{areaName ?? PROPERTY_AREA}. The map shows the area roughly; we email the exact address as soon as your payment reaches us.</p>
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
