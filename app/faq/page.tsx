import Link from 'next/link';
import { LuCalendarDays, LuCreditCard, LuKeyRound, LuLandmark, LuMail } from 'react-icons/lu';

import AirbnbReviewLinks from '../components/AirbnbReviewLinks';
import InfoPage, { InfoSection } from '../components/InfoPage';
import { cardPaymentsOn } from '../libs/sumup';
import { textsOn } from '../libs/smsWorks';

export const metadata = { title: 'FAQs' };

const link = 'font-semibold text-primary underline';

const Group: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <section className="mt-10">
        <h2 className="text-2xl font-extrabold text-ink">{title}</h2>
        {children}
    </section>
);

const Question: React.FC<{ id?: string; title: string; children: React.ReactNode }> = ({ id, title, children }) => (
    <div id={id} className="mt-5 scroll-mt-24">
        <h3 className="mb-1 text-lg font-bold text-ink">{title}</h3>
        <div className="flex flex-col gap-3 leading-relaxed text-neutral-700">{children}</div>
    </div>
);

const FaqPage = () => {
    const cards = cardPaymentsOn();
    const texts = textsOn();
    return (
    <InfoPage title="FAQs" intro="Quick answers about booking direct with us.">
        <section id="how-booking-works" className="mt-8 scroll-mt-24">
            <h2 className="mb-3 text-2xl font-extrabold text-ink">How booking works</h2>
            <ol className="flex flex-col gap-3 text-neutral-700">
                {([
                    [LuCalendarDays, 'Send a request', "Choose your dates on a home's page and tell us who's coming. You don't pay anything yet."],
                    [LuMail, 'We reply by email', `If we accept, we send ${cards ? 'a booking reference and how to pay' : 'our bank details and a booking reference'}. Your dates are held once we accept.`],
                    cards
                        ? [LuCreditCard, 'Pay by card or bank transfer', 'Use the link in our email for card, Apple Pay or Google Pay. Your booking is confirmed when we receive your payment.'] as const
                        : [LuLandmark, 'Pay by bank transfer', 'Use the reference so we can match your payment. Your booking is confirmed when it arrives.'] as const,
                    [LuKeyRound, 'Arrive', `Once you pay we email the address and directions. 30 minutes before check-in we email${texts ? ' and text' : ''} your door code.`],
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
        <Group title="Booking">
            <Question title="Do I need an account?">
                <p>No. You can send a request with just your name, email and phone number.</p>
            </Question>
            <Question title="Is there a minimum stay?">
                <p>Yes. Each home shows its minimum number of nights next to the price.</p>
            </Question>
            <Question title="How far ahead can I book?">
                <p>
                    Each home&apos;s calendar shows the dates you can book now. If the dates you want are greyed out, they are
                    either taken or not open yet. <Link href="/contact" className={link}>Ask us</Link> if you&apos;re not sure.
                </p>
            </Question>
            <Question title="Do extra guests cost more?">
                <p>
                    Each home&apos;s price covers a set number of guests, shown next to it. Above that, there is a nightly charge for
                    each extra guest, up to the most the home can sleep. Choose your number of guests to see the full price
                    before you send a request.
                </p>
            </Question>
        </Group>
        <Group title="Paying and cancelling">
            <Question title="How do I pay?">
                <p>
                    {cards
                        ? 'When we accept, we email you a link to pay by card, Apple Pay or Google Pay on SumUp\u2019s secure page. You can also pay by bank transfer using your booking reference. Your booking is confirmed once the payment reaches us.'
                        : 'When we accept, we email you our bank details and a booking reference. Pay by bank transfer using that reference. Your booking is confirmed once the payment reaches us.'}
                </p>
            </Question>
            <Question title="Can I cancel?">
                <p>
                    Yes. You get a full refund within 24 hours of our email confirming your payment, if we sent it at least
                    7 days before check-in. After that it&apos;s a full refund up to 6 weeks before check-in, 50% up to 1 month
                    before, and no refund later than that. Our{' '}
                    <Link href="/terms" className={link}>booking terms</Link> have the details.
                </p>
            </Question>
            <Question title="Can I change my dates?">
                <p>
                    Yes, once, if you ask at least 1 month before check-in and the new dates are free. If they cost more, you
                    pay the difference. Reply to any of our booking emails with the dates you&apos;d like.
                </p>
            </Question>
        </Group>
        <Group title="Your stay">
            <Question title="How do I get in?">
                <p>
                    Once your payment reaches us, we email the address and directions. Thirty minutes before check-in, we email your door code and the Wi-Fi details.{texts && ' If you gave us a UK mobile number, we text you the code too.'} See{' '}
                    <Link href="/check-in" className={link}>check-in help</Link>.
                </p>
            </Question>
            <Question title="Can I arrive early?">
                <p>
                    Check-in is from 4pm and check-out is by 10am. Early check-in is sometimes possible if you arrange it
                    with us well in advance. There is an hourly charge, shown in each home&apos;s house rules.
                </p>
            </Question>
            <Question title="Is there parking?">
                <p>
                    Yes, every home has free parking: two cars at Stonefield Park, two behind the house at High Town Road,
                    and four at Edith Road. The road at High Town Road needs a council permit. Electric cars can&apos;t be
                    charged at Stonefield Park or Edith Road.
                </p>
            </Question>
            <Question title="Can I bring a pet?">
                <p>
                    Sorry, we don&apos;t take pets at any of our homes. If you have an assistance dog,{' '}
                    <Link href="/contact" className={link}>talk to us</Link> before you book.
                </p>
            </Question>
            <Question title="Do you have a cot or a high chair?">
                <p>
                    If a home has one to add, you&apos;ll see it when you send your request. If you don&apos;t see what you
                    need, <Link href="/contact" className={link}>ask us</Link> before you book.
                </p>
            </Question>
            <Question title="Can I have a party?">
                <p>
                    Not at Edith Road, which isn&apos;t suitable for parties or stag dos. For our other homes, please{' '}
                    <Link href="/contact" className={link}>ask us</Link> before you book.
                </p>
            </Question>
        </Group>
        <Group title="Reviews">
            <Question title="Can I read reviews from past guests?">
                <p>We&apos;re new to direct booking, so you&apos;ll find most of our guest reviews on Airbnb.</p>
                <AirbnbReviewLinks />
            </Question>
            <Question id="reviews" title="Where do the reviews on this website come from?">
                <p>
                    Only from guests who booked on this website and stayed. We ask all of them by email after check-out, and
                    we don&apos;t offer anything in return. Every review goes up as written, good or bad, and the star rating
                    counts every review shown. We only take one down if it has private details in it, is abusive, or isn&apos;t
                    about a stay here. If a review looks wrong to you,{' '}
                    <Link href="/contact" className={link}>tell us</Link> and we&apos;ll check it.
                </p>
            </Question>
        </Group>
        <InfoSection title="Something else?">
            <p><Link href="/contact" className={link}>Get in touch</Link> and we&apos;ll help.</p>
        </InfoSection>
    </InfoPage>
    );
};

export default FaqPage;
