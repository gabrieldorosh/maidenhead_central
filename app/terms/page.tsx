import Link from 'next/link';
import { CANCELLATION_POLICY_LINES } from '../libs/cancellation';

import LegalPage, { LEGAL_DRAFT, List, Section } from '../components/legal/LegalPage';

// Booking terms (#67). Placeholders in [brackets] must be filled in by the
// owner before launch. Cancellation policy agreed 18 Dec 2026 (#57).

export const metadata = {
    title: 'Booking terms | Maidenhead Central',
    robots: LEGAL_DRAFT ? { index: false } : undefined,
};

const TermsPage = () => (
    <LegalPage title="Booking terms" updated="[date]">
        <Section title="About these terms">
            <p>
                These terms apply when you book a stay through this website with [owner&apos;s full name or business
                name], [postal address] (&quot;we&quot;, &quot;us&quot;). Please read them before you send a request.
                Our <Link href="/privacy" className="underline">privacy policy</Link> explains how we use your details.
            </p>
        </Section>

        <Section title="Requests and confirmation">
            <List
                items={[
                    'Sending a booking request does not reserve the dates. We will accept or decline it by email.',
                    'When we accept, we email you the total price, our bank details and a booking reference.',
                    'Your booking is confirmed once your payment has reached us. [If payment has not arrived within [X] days of acceptance, the booking may be cancelled and the dates released.]',
                    'Prices shown on the website are per night for the whole property, including VAT where it applies. Some properties charge extra per guest per night above a set number of guests.',
                    'The total you see before sending a request includes the nightly price, any extra guest charges, a one-off cleaning fee for the property, any extras you choose (such as a cot or high chair) and any discounts. It is shown again when we accept.',
                    'Booking directly with us is 5% cheaper than our listings on other sites. The discount is applied automatically to the total.',
                    'We do not take a security deposit.',
                    'The lead guest must be at least 18 and stay at the property for the whole booking.',
                ]}
            />
        </Section>

        <Section title="Payment">
            <p>
                Pay the full amount by bank transfer, using your booking reference so we can match your payment.
                [We may also offer card payment through SumUp; if you pay by card, SumUp handles your card details and
                we never see them.] We never ask for card or bank details by email or phone. If you receive such a
                request, do not reply and contact us.
            </p>
        </Section>

        <Section title="Cancellations and changes">
            <List items={CANCELLATION_POLICY_LINES.slice(0, 3)} />
            <p>
                Time is counted to your check-in date, in UK time. To cancel, email us at [contact email] with your
                booking reference. Refunds are paid back the same way you paid, within 14 days.
            </p>
            <p>
                [If you cancel too late for a full refund and we manage to rebook the same nights, we will refund what
                we receive for those nights.]
            </p>
            <p>
                The 14-day cooling-off period for online purchases does not apply to accommodation booked for
                specific dates, so the policy above is what applies.
            </p>
            <p>
                To change your dates or number of guests, contact us. We will do our best to help, subject to
                availability and any difference in price.
            </p>
            <p>
                If we have to cancel your booking (for example, because the property becomes unavailable), we will
                tell you as soon as possible and refund everything you have paid.
            </p>
        </Section>

        <Section title="Your stay">
            <List
                items={[
                    'Once your payment has reached us, we email you a receipt with the address, directions, check-in and check-out times and house rules.',
                    'The door code and WiFi password are emailed to you 30 minutes before check-in.',
                    'Please keep the door code private and do not share it beyond your group.',
                    'The number of guests must not exceed the number in your booking and the maximum for the property.',
                    'Each property has its own house rules, shown on its page and in your check-in email. By booking you agree to follow them. We may ask guests who seriously break them to leave, without a refund.',
                    'Please leave the property in a reasonable condition. We may charge for damage beyond normal wear and tear, or for extra cleaning, and will show you evidence first.',
                ]}
            />
        </Section>

        <Section title="Our responsibility to you">
            <p>
                We will provide the property as described, with reasonable care and skill. We are not responsible for
                losses that were not foreseeable, for events outside our reasonable control, or for your belongings.
                Nothing in these terms limits liability that cannot be limited by law, including for death or
                personal injury caused by negligence, or your statutory rights as a consumer.
            </p>
        </Section>

        <Section title="Complaints and law">
            <p>
                If something is not right during your stay, tell us straight away at [contact email] or [contact phone] so we
                can fix it. These terms are governed by the law of England and Wales, and you can bring
                proceedings in the courts of your home part of the UK.
            </p>
        </Section>
    </LegalPage>
);

export default TermsPage;
