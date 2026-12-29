import Image from 'next/image';
import Link from 'next/link';

import AirbnbReviewLinks from '../components/AirbnbReviewLinks';
import InfoPage, { InfoSection } from '../components/InfoPage';
import { listingHost } from '../libs/host';
import { listingPath } from '../libs/listingAddress';
import { publicListingWhere } from '../libs/listingVisibility';
import { DIRECT_BOOKING_DISCOUNT_PERCENT } from '../libs/pricing';
import prisma from '../libs/prismadb';

export const metadata = {
    title: 'About us',
    description: "Meet the family behind Maidenhead Central. We let our own homes around Maidenhead, and you book direct with us.",
};
export const dynamic = 'force-dynamic';

const link = 'font-semibold text-primary underline';

async function getHomes() {
    try {
        return await prisma.listing.findMany({
            where: publicListingWhere,
            select: {
                id: true, title: true, slug: true, areaName: true,
                hostName: true, hostImage: true, hostBio: true,
                user: { select: { name: true, image: true } },
            },
            orderBy: { createdAt: 'asc' },
        });
    } catch (error) {
        console.error('About page: could not load homes', error);
        return [];
    }
}

const AboutPage = async () => {
    const homes = await getHomes();
    // The name and photo set under "Hosted by" on the homes
    const hosts = homes.map(listingHost);
    const host = hosts.find((h) => h.name && h.image) ?? hosts.find((h) => h.name);

    return (
        <InfoPage title="About us" intro="We're a local family, and we let our homes around Maidenhead for short stays.">
            {host && (
                <div className="mt-8 flex items-center gap-5">
                    {host.image && (
                        <Image src={host.image} alt={host.name ?? ''} width={112} height={112} className="h-28 w-28 shrink-0 rounded-2xl object-cover" />
                    )}
                    <div>
                        <p className="text-xl font-extrabold text-ink">{host.name}</p>
                        <p className="mt-1 leading-relaxed text-neutral-700">Your host. Booking requests and messages come straight to the family.</p>
                    </div>
                </div>
            )}
            {homes.length > 0 && (
                <InfoSection title="Our homes">
                    <ul className="flex flex-col gap-1.5">
                        {homes.map((home) => (
                            <li key={home.id}>
                                <Link href={listingPath(home)} className={link}>{home.title}</Link>
                                {home.areaName && <>, {home.areaName}</>}
                            </li>
                        ))}
                    </ul>
                </InfoSection>
            )}
            <InfoSection title="Why book direct?">
                <p>
                    You deal with us from your first question to check-out, and you get {DIRECT_BOOKING_DISCOUNT_PERCENT}% off every stay.
                    You don&apos;t pay anything until we&apos;ve accepted your request. See{' '}
                    <Link href="/faq#how-booking-works" className={link}>how booking works</Link>.
                </p>
            </InfoSection>
            <InfoSection title="What past guests say">
                <p>We&apos;re new to direct booking, so you&apos;ll find most of our guest reviews on Airbnb.</p>
                <AirbnbReviewLinks />
            </InfoSection>
            <InfoSection title="Questions?">
                <p><Link href="/contact" className={link}>Get in touch</Link> and we&apos;ll help.</p>
            </InfoSection>
        </InfoPage>
    );
};

export default AboutPage;
