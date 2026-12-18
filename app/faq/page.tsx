import Link from 'next/link';

import InfoPage, { InfoSection } from '../components/InfoPage';

export const metadata = { title: 'FAQs | Maidenhead Central' };

const FaqPage = () => (
    <InfoPage title="FAQs" intro="Quick answers about booking direct with us.">
        <InfoSection title="How do I book?">
            <p>
                Choose your dates on a home&apos;s page and send a booking request. We reply by email to accept or
                decline. Your dates aren&apos;t reserved until we accept.
            </p>
        </InfoSection>
        <InfoSection title="Do I need an account?">
            <p>No. You can send a request with just your name, email and phone number. An account lets you save homes.</p>
        </InfoSection>
        <InfoSection title="How do I pay?">
            <p>
                When we accept, we email you our bank details and a booking reference. Pay by bank transfer using that
                reference. Your booking is confirmed once the payment reaches us.
            </p>
        </InfoSection>
        <InfoSection title="Is there a minimum stay?">
            <p>Yes. Each home shows its minimum number of nights next to the price.</p>
        </InfoSection>
        <InfoSection title="How do I get in?">
            <p>
                On the morning you arrive, we email the address, directions, check-in time and door code. See{' '}
                <Link href="/check-in" className="font-semibold text-primary underline">check-in help</Link>.
            </p>
        </InfoSection>
        <InfoSection title="Can I cancel?">
            <p>
                Our <Link href="/terms" className="font-semibold text-primary underline">booking terms</Link> explain
                cancellations and changes.
            </p>
        </InfoSection>
        <InfoSection title="Something else?">
            <p><Link href="/contact" className="font-semibold text-primary underline">Get in touch</Link> and we&apos;ll help.</p>
        </InfoSection>
    </InfoPage>
);

export default FaqPage;
