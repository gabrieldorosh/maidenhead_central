import Link from 'next/link';

import WhatsAppButton from '../components/WhatsAppButton';
import InfoPage, { InfoSection } from '../components/InfoPage';
import { BUSINESS_ADDRESS, BUSINESS_NAME, LEGAL_CONTACT_EMAIL } from '../components/legal/LegalPage';
import { CONTACT_PHONE } from '../libs/contact';
import { publicListingWhere } from '../libs/listingVisibility';
import prisma from '../libs/prismadb';
import { getReplyTime } from '../libs/replyTime.server';
import { whatsappLink } from '../libs/whatsapp';
import { getPublicWhatsAppSettings } from '../libs/whatsapp.server';
import EnquiryForm from './EnquiryForm';

export const metadata = { title: 'Contact us' };
export const dynamic = 'force-dynamic';

const link = 'font-semibold text-primary underline';

async function getHomes() {
    try {
        return await prisma.listing.findMany({
            where: publicListingWhere,
            select: { id: true, title: true },
            orderBy: { createdAt: 'asc' },
        });
    } catch (error) {
        console.error('Contact page: could not load homes', error);
        return [];
    }
}

const ContactPage = async ({ searchParams }: { searchParams: Promise<{ home?: string }> }) => {
    const [homes, { home }, whatsapp, replyTime] = await Promise.all([getHomes(), searchParams, getPublicWhatsAppSettings(), getReplyTime()]);
    const whatsappHref = whatsappLink(whatsapp, homes.find((h) => h.id === home));

    return (
        <InfoPage title="Contact us" intro={`Questions about a home, dates or a booking? Send us a message and we'll reply by email. ${replyTime}`}>
            <InfoSection title="Send us a message">
                <EnquiryForm replyTime={replyTime} homes={homes} defaultListingId={homes.some((h) => h.id === home) ? home : undefined} />
            </InfoSection>
            {whatsappHref && (
                <InfoSection title="Prefer WhatsApp?">
                    <p>Send us a quick question there. To book, choose your dates on the home&apos;s page.</p>
                    <div className="sm:w-72">
                        <WhatsAppButton href={whatsappHref} />
                    </div>
                </InfoSection>
            )}
            <InfoSection title="Contact details">
                <p>Email: <a className={link} href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a></p>
                {CONTACT_PHONE && <p>Phone: <a className={link} href={`tel:${CONTACT_PHONE.replace(/\s/g, '')}`}>{CONTACT_PHONE}</a></p>}
                <p>Post: {BUSINESS_NAME}, {BUSINESS_ADDRESS}</p>
            </InfoSection>
            <InfoSection title="Already booked?">
                <p>
                    You can also reply to any email we&apos;ve sent about your booking. Replies go straight to us. Have your booking
                    reference (it starts MC) to hand. For arrival day, see <Link href="/check-in" className={link}>check-in help</Link>.
                </p>
            </InfoSection>
        </InfoPage>
    );
};

export default ContactPage;
