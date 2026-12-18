import Link from 'next/link';

import InfoPage, { InfoSection } from '../components/InfoPage';

export const metadata = { title: 'Check-in help | Maidenhead Central' };

const CheckInPage = () => (
    <InfoPage title="Check-in help" intro="Everything you need to get into your home on arrival day.">
        <InfoSection title="Your check-in email">
            <p>
                Thirty minutes before check-in, we email you the address, directions, check-in and check-out times, the
                Wi-Fi details and your door code. It goes to the email address on your booking.
            </p>
            <p>It&apos;s only sent once your payment has reached us.</p>
        </InfoSection>
        <InfoSection title="Can't find it?">
            <p>Check your spam or junk folder, and search your inbox for &quot;Maidenhead Central&quot;.</p>
            <p>
                Still nothing by midday? Reply to any email from us, or{' '}
                <Link href="/contact" className="font-semibold text-primary underline">contact us</Link>.
            </p>
        </InfoSection>
        <InfoSection title="Your door code">
            <p>Please keep it private and don&apos;t share it beyond your group.</p>
        </InfoSection>
    </InfoPage>
);

export default CheckInPage;
