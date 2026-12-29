'use client';

import { minStayLabel } from "@/app/libs/dateRange";
import { PiBathtubBold, PiBedBold, PiFileTextBold, PiMoonBold, PiUsersBold } from "react-icons/pi";

import { PROPERTY_AREA, PROPERTY_AREA_LATLNG } from "@/app/libs/siteLocation";
import Avatar from "../Avatar";
import AreaMap from "./AreaMap";
import CancellationPolicyBox from "./CancellationPolicyBox";
import AmenityList from "./AmenityList";
import InfoDialogBox from "./InfoDialogBox";
import ReviewList from "./ReviewList";
import RoomList from "./RoomList";
import { PublicReview } from "@/app/libs/reviews";
import { ListingExtra } from "@/app/libs/extras";
import { HomeRoom, bedroomsLabel, sleepsLabel, textLines } from "@/app/libs/homeRooms";
import { HouseCharge, petsLabel, ruleGroups } from "@/app/libs/houseRules";

interface ListingInfoProps {
    host: { name: string | null; image: string | null; bio: string },
    description: React.ReactNode, // already formatted, so visitors don't download the formatter
    guestCount: number,
    roomCount: number,
    bathroomCount: number,
    minStay: number,
    amenities?: string[],
    rooms?: HomeRoom[] | null,
    extras?: ListingExtra[] | null,
    madeUpBeds?: number | null,
    accessNotes?: string | null,
    airbnbReviews?: string | null, // the home's Airbnb page
    title: string,
    areaName?: string | null,
    areaLat?: number | null,
    areaLng?: number | null,
    stayRules?: StayRules | null,
    reviews?: PublicReview[],
}

// Public part of the check-in details, set in listing settings
export interface StayRules {
    houseRules: string | null;
    charges?: HouseCharge[];
    petsAllowed?: boolean | null;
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
    rooms,
    extras,
    madeUpBeds,
    accessNotes,
    airbnbReviews,
    title,
    stayRules,
    reviews = [],
}) => {
    const facts = [
        { icon: PiUsersBold, label: sleepsLabel(guestCount, madeUpBeds) },
        { icon: PiBedBold, label: bedroomsLabel(roomCount, rooms) },
        { icon: PiBathtubBold, label: plural(bathroomCount, 'bathroom') },
        { icon: PiMoonBold, label: minStayLabel(minStay) },
    ];

    const timesLine = [stayRules?.checkInTime && `Check in after ${stayRules.checkInTime}`, stayRules?.checkOutTime && `check out before ${stayRules.checkOutTime}`]
        .filter(Boolean).join(', ').replace(/^c/, 'C');
    const pets = petsLabel(stayRules?.petsAllowed);
    const groups = ruleGroups(stayRules?.houseRules);
    const charges = stayRules?.charges ?? [];
    const rulesSummary = [timesLine, pets && `${pets}.`].filter(Boolean).join('. ') || groups[0]?.rules[0] || '';
    const hasRules = Boolean(rulesSummary || charges.length);
    const access = textLines(accessNotes);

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
                {description}
            </section>

            <RoomList rooms={rooms} extras={extras} guestCount={guestCount} madeUpBeds={madeUpBeds} />

            <AmenityList amenities={amenities} />

            {access.length > 0 && (
                <section aria-labelledby="access-heading">
                    <h2 id="access-heading" className="text-xl font-bold text-ink">Access</h2>
                    <ul className="mt-2 list-disc space-y-1.5 pl-5 text-slate-700">
                        {access.map((line) => <li key={line}>{line}</li>)}
                    </ul>
                </section>
            )}

            <section aria-label="House rules and cancellation" className="grid gap-3 sm:grid-cols-2">
                {hasRules && (
                    <InfoDialogBox id="house-rules" icon={PiFileTextBold} title="House rules" summary={rulesSummary || 'What we ask of guests'}>
                        {timesLine && <p className="mt-3 font-semibold text-ink">{timesLine}</p>}
                        {pets && <p className={`font-semibold text-ink ${timesLine ? 'mt-1' : 'mt-3'}`}>{pets}</p>}
                        {groups.map(({ heading, rules }, index) => (
                            <div key={index} className="mt-5">
                                {heading && <h3 className="font-bold text-ink">{heading}</h3>}
                                <ul className="mt-1 list-disc space-y-1.5 pl-5 text-slate-700">
                                    {rules.map((rule) => <li key={rule}>{rule}</li>)}
                                </ul>
                            </div>
                        ))}
                        {charges.length > 0 && (
                            <table className="mt-5 w-full text-left text-slate-700">
                                <caption className="pb-1 text-left font-bold text-ink">Charges</caption>
                                <thead className="sr-only"><tr><th scope="col">What for</th><th scope="col">Cost</th></tr></thead>
                                <tbody className="divide-y divide-line border-y border-line">
                                    {charges.map(({ item, cost }) => (
                                        <tr key={item}>
                                            <th scope="row" className="py-2.5 pl-0 pr-4 align-top font-normal">{item}</th>
                                            <td className="min-w-[7rem] py-2.5 pr-0 text-right align-top font-semibold text-ink">{cost}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </InfoDialogBox>
                )}
                <CancellationPolicyBox />
            </section>

            <ReviewList reviews={reviews} />

            {airbnbReviews && (
                <p className="text-slate-700">
                    We&apos;re new to direct booking, so you&apos;ll find most of our guest reviews on Airbnb.{' '}
                    <a href={airbnbReviews} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">
                        Read {title}&apos;s reviews on Airbnb
                    </a>
                </p>
            )}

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
                        ? <AreaMap center={[areaLat, areaLng]} zoom={14} radius={600} />
                        : <AreaMap center={PROPERTY_AREA_LATLNG} zoom={13} radius={2500} />}
                </div>
            </section>
        </div>
    );
}

export default ListingInfo;
