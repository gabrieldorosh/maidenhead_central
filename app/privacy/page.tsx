import Link from 'next/link';

import { cardPaymentsOn } from '../libs/sumup';

import { textsOn } from '../libs/smsWorks';
import VisitCounting from './VisitCounting';
import LegalPage, { BUSINESS_ADDRESS, BUSINESS_NAME, LEGAL_DRAFT, List, Mail, Section } from '../components/legal/LegalPage';
import { whatsappOn } from '../libs/whatsapp';
import { getPublicWhatsAppSettings } from '../libs/whatsapp.server';

// UK GDPR privacy notice (#67).

export const metadata = {
    title: 'Privacy policy',
    robots: LEGAL_DRAFT ? { index: false } : undefined,
};

// How visits are counted, after every other change so far
const PRIVACY_UPDATED = '1 January 2027';

// The WhatsApp setting can change at any time
export const dynamic = 'force-dynamic';

const PrivacyPage = async () => {
    const cards = cardPaymentsOn();
    const texts = textsOn();
    // WhatsApp is mentioned only while its button is on
    const whatsapp = whatsappOn(await getPublicWhatsAppSettings());
    return (
    <LegalPage title="Privacy policy" updated={PRIVACY_UPDATED}>
        <Section title="Who we are">
            <p>
                Maidenhead Central (maidenheadcentral.com) is run by {BUSINESS_NAME}, {BUSINESS_ADDRESS}{' '}
                (&quot;we&quot;, &quot;us&quot;). We are the controller of the personal data described here.
                Contact us about anything in this policy at <Mail />.
            </p>
        </Section>

        <Section title="What we collect">
            <List
                items={[
                    <><strong>Booking requests:</strong> your name, email address, phone number, number of guests, dates, any extras you choose and any message you send.</>,
                    <><strong>Bookings:</strong> booking reference, amounts and payment status. We do not collect or store card or bank details; {cards ? 'you pay on SumUp\u2019s secure page, or by bank transfer from your own bank.' : 'you pay us by bank transfer from your own bank.'}</>,
                    <><strong>Enquiries:</strong> your name, email address, phone number (if you give it), the home you ask about and your message, when you use our contact form or email us.{whatsapp && ' If you message us on WhatsApp, we also see your WhatsApp number and profile name.'}</>,
                    <><strong>Reviews:</strong> the star rating, review and name you choose to give after your stay. We show them on the home&apos;s page with the month you stayed.</>,
                    <><strong>Accounts</strong> (hosts, staff and anyone who signs up): name, email address, password (stored only as a one-way hash; password reset links expire after an hour and are also stored only as a hash) or the details your Google sign-in shares with us (name, email, profile picture).</>,
                    <><strong>Technical data:</strong> a sign-in cookie if you log in; for up to a day after someone tries to log in, sign up, reset a password or send a booking request, scrambled versions of the email address and IP address used, to stop password guessing and spam. We do not use advertising or tracking cookies, so we do not show a cookie banner.</>,
                    <><strong>Error reports:</strong> if something on the site goes wrong for you, which page it was, what failed and the type of browser and device (such as Safari on iPhone), so we can fix it. They do not include your name or contact details. To stop misuse, we keep a scrambled version of your IP address for up to a day.</>,
                ]}
            />
        </Section>

        <Section title="Why we use it, and our legal basis">
            <List
                items={[
                    <>To answer your enquiry: <em>our legitimate interests</em> in replying to people who contact us.</>,
                    <>To handle your booking request, take payment, send your check-in details and look after your stay: <em>necessary for a contract with you</em>, or to take steps you asked for before one.</>,
                    <>To ask for and show reviews of our homes: <em>our legitimate interests</em> in helping other guests choose.</>,
                    <>To keep financial records: <em>legal obligation</em> (tax rules).</>,
                    <>To count visits and improve the website: <em>our legitimate interests</em> in knowing how it is used.</>,
                    <>To keep the site secure, prevent double bookings and fix problems: <em>our legitimate interests</em> in running a safe, working booking service.</>,
                ]}
            />
            <p>We do not sell your data, use it for advertising, or send marketing emails.</p>
            <p>
                <strong>Security cameras.</strong> Our properties have a video doorbell, and some also have security
                cameras covering the outside of the house. Each property&apos;s page lists its cameras. We use
                them to keep the property and guests safe and to deal with damage or break-ins (our legitimate
                interests). Footage is kept for 30 days, then deleted automatically, unless we need it for an
                incident or the police ask for it.
            </p>
            <p>
                There are no cameras inside any of our properties.
            </p>
        </Section>

        <Section title="How we count visits">
            <p>
                To see how our website is used and make it better, we count visits with Vercel Web Analytics. It records
                the pages viewed, the steps taken towards a booking, the website you came from, your rough location, and
                your type of device and browser. It does not use cookies, and we only see totals, never who you are.
                Vercel recognises repeat views for up to 24 hours, then forgets them, and uses the figures only to
                provide this service to us.
            </p>
            <p>You can turn this off:</p>
            <VisitCounting />
        </Section>

        <Section title="Who we share it with">
            <p>Only the service providers we need to run the site, who process data on our behalf:</p>
            <List
                items={[
                    'Vercel (website hosting and visitor statistics)',
                    'MongoDB Atlas (database)',
                    'Resend (sending emails)',
                    ...(texts ? ['The SMS Works (texting your door code: your mobile number, the home\u2019s name and the code)'] : []),
                    'Cloudinary (property photos)',
                    'Google (only if you choose to sign in with it)',
                    ...(whatsapp ? ['WhatsApp (only if you choose to message us there)'] : []),
                ]}
            />
            {cards && (
                <p>
                    If you pay by card, SumUp takes the payment. We send it the amount, your booking reference and the
                    property&apos;s name; you give your card details to SumUp directly, and it handles them under{' '}
                    <a href="https://www.sumup.com/en-gb/privacy/" className="underline" target="_blank" rel="noreferrer">its own privacy policy</a>.
                </p>
            )}
            <p>
                Some of these providers are based in, or use servers in, the United States. Where data leaves the UK
                it is protected by the UK-US data bridge or the UK International Data Transfer Agreement or Addendum.
                We may also share data if the law requires it.
            </p>
            <p>
                Our cleaners see only which dates a property needs cleaning, never your name or contact details.
            </p>
            <p>
                We keep our calendar in step with other booking sites (such as Airbnb) by exchanging which dates are
                booked. No guest details are shared in either direction.
            </p>
        </Section>

        <Section title="How long we keep it">
            <List
                items={[
                    'Booking records: 6 years after your stay, for tax purposes.',
                    'Requests that did not lead to a stay, and enquiries: 12 months.',
                    'Reviews: for as long as we let the home, or until you ask us to remove yours.',
                    'Error reports: 90 days after the error last happened.',
                    'Accounts: until you ask us to delete yours.',
                ]}
            />
        </Section>

        <Section title="Your rights">
            <p>
                You can ask to see the personal data we hold about you, have it corrected or deleted, restrict or
                object to how we use it, or receive a copy to take elsewhere. Email <Mail />; we will reply
                within one month. Some data we must keep for legal reasons even if you ask us to delete it.
            </p>
            <p>
                If you are unhappy with how we handle your data, please tell us first. You can also complain to the
                Information Commissioner&apos;s Office at{' '}
                <a href="https://ico.org.uk/make-a-complaint/" className="underline" target="_blank" rel="noreferrer">
                    ico.org.uk
                </a>{' '}
                or on 0303 123 1113.
            </p>
        </Section>

        <Section title="Changes">
            <p>
                We will update this page if anything changes and show the date at the top. See also our{' '}
                <Link href="/terms" className="underline">booking terms</Link>.
            </p>
        </Section>
    </LegalPage>
    );
};

export default PrivacyPage;
