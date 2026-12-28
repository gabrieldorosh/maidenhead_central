import Link from 'next/link';
import { LuCalendarDays, LuCreditCard, LuKeyRound, LuLandmark, LuMail } from 'react-icons/lu';

import { cardPaymentsOn } from '../libs/sumup';
import InfoPage, { InfoSection } from '../components/InfoPage';

export const metadata = { title: 'FAQs' };

const FaqPage = () => {
    const cards = cardPaymentsOn();
    return (
    <InfoPage title="FAQs" intro="Quick answers about booking direct with us.">
        <section id="how-booking-works" className="mt-8 scroll-mt-24">
            <h2 className="mb-3 text-xl font-extrabold text-ink">How booking works</h2>
            <ol className="flex flex-col gap-3 text-neutral-700">
                {([
                    [LuCalendarDays, 'Send a request', "Choose your dates on a home's page and tell us who's coming. You don't pay anything yet."],
                    [LuMail, 'We reply by email', `If we accept, we send ${cards ? 'a booking reference and how to pay' : 'our bank details and a booking reference'}. Your dates are held once we accept.`],
                    cards
                        ? [LuCreditCard, 'Pay by card or bank transfer', 'Use the link in our email for card, Apple Pay or Google Pay. Your booking is confirmed when we receive your payment.'] as const
                        : [LuLandmark, 'Pay by bank transfer', 'Use the reference so we can match your payment. Your booking is confirmed when it arrives.'] as const,
                    [LuKeyRound, 'Arrive', 'Once you pay we email the address and directions. 30 minutes before check-in we email your door code.'],
                ] as const).map(([Icon, title, text]) => (
                    <li key={title} className="flex gap-4">
                        <Icon aria-hidden="true" className="mt-0.5 h-6 w-6 shrink-0 text-primary" strokeWidth={1.8} />
                        <div>
                            <p className="font-bold text-ink">{title}</p>
                            <p className="leading-relaxed">{text}</p>
                        </div>
                    </li>
                ))}
            </ol>
        </section>
        <InfoSection title="Do I need an account?">
            <p>No. You can send a request with just your name, email and phone number.</p>
        </InfoSection>
        <InfoSection title="How do I pay?">
            <p>
                {cards
                    ? 'When we accept, we email you a link to pay by card, Apple Pay or Google Pay on SumUp\u2019s secure page. You can also pay by bank transfer using your booking reference. Your booking is confirmed once the payment reaches us.'
                    : 'When we accept, we email you our bank details and a booking reference. Pay by bank transfer using that reference. Your booking is confirmed once the payment reaches us.'}
            </p>
        </InfoSection>
        <InfoSection title="Is there a minimum stay?">
            <p>Yes. Each home shows its minimum number of nights next to the price.</p>
        </InfoSection>
        <InfoSection title="How do I get in?">
            <p>
                Once your payment reaches us, we email the address and directions. Thirty minutes before check-in, we email your door code and the Wi-Fi details. See{' '}
                <Link href="/check-in" className="font-semibold text-primary underline">check-in help</Link>.
            </p>
        </InfoSection>
        <InfoSection title="Can I cancel?">
            <p>
                Yes. You get a full refund if you cancel at least 6 weeks before check-in, and 50% if you cancel at
                least 1 month before. After that there is no refund. Our{' '}
                <Link href="/terms" className="font-semibold text-primary underline">booking terms</Link> have the details.
            </p>
        </InfoSection>
        <section id="reviews" className="mt-8 scroll-mt-24">
            <h2 className="mb-2 text-xl font-extrabold text-ink">Where do your reviews come from?</h2>
            <p className="leading-relaxed text-neutral-700">
                Only from guests who booked on this website and stayed. We ask all of them by email after check-out, and
                we don&apos;t offer anything in return. Every review goes up as written, good or bad, and the star rating
                counts every review shown. We only take one down if it has private details in it, is abusive, or isn&apos;t
                about a stay here. If a review looks wrong to you,{' '}
                <Link href="/contact" className="font-semibold text-primary underline">tell us</Link> and we&apos;ll check it.
            </p>
        </section>
        <InfoSection title="Something else?">
            <p><Link href="/contact" className="font-semibold text-primary underline">Get in touch</Link> and we&apos;ll help.</p>
        </InfoSection>
    </InfoPage>
    );
};

export default FaqPage;
