import Link from 'next/link';

import { textsOn } from '../libs/smsWorks';
import InfoPage, { InfoSection } from '../components/InfoPage';

export const metadata = { title: 'Check-in help' };

const CheckInPage = () => {
    const texts = textsOn();
    return (
    <InfoPage title="Check-in help" intro="Everything you need to get into your home on arrival day.">
        <InfoSection title="Your check-in email">
            <p>
                As soon as your payment reaches us, we email your receipt with the address, directions and check-in and
                check-out times.
            </p>
            <p>
                Thirty minutes before check-in, we email your door code and the Wi-Fi details. Both emails go to the email
                address on your booking.{texts && ' If you gave us a UK mobile number, we also text you the code. The text comes from MhdCentral.'}
            </p>
        </InfoSection>
        <InfoSection title="Can't find it?">
            <p>Check your spam or junk folder, and search your inbox for &quot;Maidenhead Central&quot;.</p>
            <p>
                Still nothing at check-in time? Reply to any email we've sent about your booking (it comes straight to us), or{' '}
                <Link href="/contact" className="font-semibold text-primary underline">contact us</Link>.
            </p>
        </InfoSection>
        <InfoSection title="Your door code">
            <p>Please keep it private and don&apos;t share it beyond your group.</p>
        </InfoSection>
    </InfoPage>
    );
};

export default CheckInPage;
