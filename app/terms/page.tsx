import Link from 'next/link';
import { cardPaymentsOn } from '../libs/sumup';
import { CANCELLATION_POLICY_LINES, DATE_CHANGE_LINES } from '../libs/cancellation';

import { getArrivalPhone } from '../libs/arrivalPhone.server';
import { textsOn } from '../libs/smsWorks';
import LegalPage, { BUSINESS_ADDRESS, BUSINESS_NAME, LEGAL_DRAFT, List, Mail, Section, UPDATED } from '../components/legal/LegalPage';

// Booking terms (#67). Cancellation policy agreed 18 Dec 2026 (#57). Bump
// TERMS_VERSION in app/libs/terms.ts whenever this changes materially.

export const metadata = {
    title: 'Booking terms',
    robots: LEGAL_DRAFT ? { index: false } : undefined,
};

// The number for guests to ring can be added or removed at any time
export const dynamic = 'force-dynamic';

const TermsPage = async () => {
    const cards = cardPaymentsOn();
    const texts = textsOn();
    const phone = !!(await getArrivalPhone());
    return (
    <LegalPage title="Booking terms" updated={UPDATED}>
        <Section title="About these terms">
            <p>
                These terms apply when you book a stay through this website with {BUSINESS_NAME}, {BUSINESS_ADDRESS}{' '}
                (&quot;we&quot;, &quot;us&quot;). Please read them before you send a request.
                Our <Link href="/privacy" className="underline">privacy policy</Link> explains how we use your details.
            </p>
        </Section>

        <Section title="Requests and confirmation">
            <List
                items={[
                    'Sending a booking request does not reserve the dates. We will accept or decline it by email.',
                    cards
                        ? 'When we accept, we email you the total price, a booking reference and how to pay.'
                        : 'When we accept, we email you the total price, our bank details and a booking reference.',
                    'Please pay within 3 days of us accepting, or sooner if your stay is close: the date is in our acceptance email. Your booking is confirmed once your payment has reached us. If it has not arrived by then, we may cancel the booking and release the dates.',
                    'Prices shown on the website are per night for the whole property, including VAT where it applies. Some properties charge extra per guest per night above a set number of guests.',
                    'The total you see before sending a request includes the nightly price, any extra guest charges, a one-off cleaning fee for the property, any extras you add (where the property offers them) and any discounts. It is shown again when we accept.',
                    'You get 5% off our normal price when you book directly with us, including the cleaning fee but not extras. The discount is applied automatically to the total.',
                    'We do not take a security deposit.',
                    'The lead guest must be at least 18 and stay at the property for the whole booking.',
                ]}
            />
        </Section>

        <Section title="Payment">
            <p>
                {cards
                    ? 'Pay the full amount by card, Apple Pay or Google Pay using the link in our acceptance email, or by bank transfer, using your booking reference so we can match your payment. Card payments are taken by SumUp on its own secure page, at no extra cost to you.'
                    : 'Pay the full amount by bank transfer, using your booking reference so we can match your payment.'}{' '}
                We never ask for card or bank details by email or phone. If you receive such a
                request, do not reply and contact us.
            </p>
        </Section>

        <Section title="Cancellations and changes">
            <List items={CANCELLATION_POLICY_LINES.slice(0, -1)} />
            <p>
                Time is counted to your check-in date, in UK time. To cancel, email us at <Mail /> with your
                booking reference. Refunds are paid back the same way you paid, within 14 days.
            </p>
            <p>
                The 14-day cooling-off period for online purchases does not apply to accommodation booked for
                specific dates, so the policy above is what applies.
            </p>
            <p>
                <strong>Changing your dates.</strong> Email us at <Mail /> with your booking reference and the dates you
                would like. The property&apos;s minimum stay still applies.
            </p>
            <List items={DATE_CHANGE_LINES} />
            <p>
                Your stay is moved once we confirm it by email. To change the number of guests, contact us: this depends
                on the maximum for the property, and the price may change.
            </p>
            <p>
                If we have to cancel your booking (for example, because the property becomes unavailable), we will
                tell you as soon as possible and refund everything you have paid.
            </p>
        </Section>

        <Section title="Your stay">
            <List
                items={[
                    'Check-in is from 4pm and check-out is by 10am, unless the property\u2019s page says otherwise.',
                    'Once your payment has reached us, we email you a receipt with the address, directions, check-in and check-out times and house rules.',
                    `The door code and WiFi password are emailed to you 30 minutes before check-in.${texts ? ' If you gave us a UK mobile number, we text you the code as well.' : ''}`,
                    'Please keep the door code private and do not share it beyond your group.',
                    'The number of guests must not exceed the number in your booking and the maximum for the property.',
                    'Each property has its own house rules, shown on its page and in your check-in email. By booking you agree to follow them. We may ask guests who seriously break them to leave, without a refund.',
                    'Please leave the property tidy, with rubbish dealt with as the house rules describe.',
                ]}
            />
            <p>
                We do not take a deposit, but these charges may apply. The amounts for each property are in its house
                rules, and we will show you evidence before charging for anything you did not arrange in advance.
            </p>
            <List
                items={[
                    'Early check-in or late check-out, if arranged with us in advance: an hourly charge.',
                    'Rubbish left unsorted or too much rubbish left behind: a charge for sorting or removing it.',
                    'Charging an electric car at the property, which is not allowed: a charge per car per day.',
                    'Missing or damaged items, such as cutlery, coat hangers or pans: the cost of replacing them.',
                    'Damage beyond normal wear and tear, or extra cleaning: the reasonable cost of putting it right.',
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
                If something is not right during your stay, tell us straight away by email at <Mail />{phone && ' or on the phone number in your booking emails'}, so we
                can fix it. These terms are governed by the law of England and Wales, and you can bring
                proceedings in the courts of your home part of the UK.
            </p>
        </Section>
    </LegalPage>
    );
};

export default TermsPage;
