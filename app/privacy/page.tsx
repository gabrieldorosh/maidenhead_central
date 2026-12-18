import Link from 'next/link';

import LegalPage, { LEGAL_DRAFT, List, Section } from '../components/legal/LegalPage';

// UK GDPR privacy notice (#67). Placeholders in [brackets] must be filled in
// by the owner before launch.

export const metadata = {
    title: 'Privacy policy | Maidenhead Central',
    robots: LEGAL_DRAFT ? { index: false } : undefined,
};

const PrivacyPage = () => (
    <LegalPage title="Privacy policy" updated="[date]">
        <Section title="Who we are">
            <p>
                Maidenhead Central (maidenheadcentral.com) is run by [owner&apos;s full name or business name], [postal address]
                (&quot;we&quot;, &quot;us&quot;). We are the controller of the personal data described here.
                Contact us about anything in this policy at [contact email].
            </p>
        </Section>

        <Section title="What we collect">
            <List
                items={[
                    <><strong>Booking requests:</strong> your name, email address, phone number, number of guests, dates, any extras you choose and any message you send.</>,
                    <><strong>Bookings:</strong> booking reference, amounts and payment status. We do not collect or store card or bank details; you pay us by bank transfer from your own bank. [If you pay by card, SumUp collects your card details directly.]</>,
                    <><strong>Enquiries:</strong> your name, email address, phone number (if you give it), the home you ask about and your message, when you use our contact form or email us.</>,
                    <><strong>Accounts</strong> (hosts, staff and anyone who signs up): name, email address, password (stored only as a one-way hash; password reset links expire after an hour and are also stored only as a hash) or the details your Google or GitHub sign-in shares with us (name, email, profile picture).</>,
                    <><strong>Technical data:</strong> a sign-in cookie if you log in, and anonymous page-view statistics (Vercel Web Analytics) that do not use cookies or identify you. We do not use advertising or tracking cookies, so we do not show a cookie banner.</>,
                ]}
            />
        </Section>

        <Section title="Why we use it, and our legal basis">
            <List
                items={[
                    <>To answer your enquiry: <em>our legitimate interests</em> in replying to people who contact us.</>,
                    <>To handle your booking request, take payment, send your check-in details and look after your stay: <em>necessary for a contract with you</em>, or to take steps you asked for before one.</>,
                    <>To keep financial records: <em>legal obligation</em> (tax rules).</>,
                    <>To keep the site secure, prevent double bookings and fix problems: <em>our legitimate interests</em> in running a safe, working booking service.</>,
                ]}
            />
            <p>We do not sell your data, use it for advertising, or send marketing emails.</p>
            <p>
                <strong>Security cameras.</strong> Some properties have a video doorbell and outdoor security cameras
                covering the entrances and the outside of the house. Each property&apos;s page lists its cameras. We use
                them to keep the property and guests safe and to deal with damage or break-ins (our legitimate
                interests). Footage is kept for [30] days, then deleted automatically, unless we need it for an
                incident or the police ask for it. There are no cameras in bedrooms or bathrooms, and any indoor camera
                is switched off or covered while guests are staying.
            </p>
        </Section>

        <Section title="Who we share it with">
            <p>Only the service providers we need to run the site, who process data on our behalf:</p>
            <List
                items={[
                    'Vercel (website hosting)',
                    'MongoDB Atlas (database)',
                    'Resend (sending emails)',
                    'Cloudinary (property photos)',
                    'Google and GitHub (only if you choose to sign in with them)',
                    '[SumUp (card payments, if you pay by card)]',
                ]}
            />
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
                    'Accounts: until you ask us to delete yours.',
                ]}
            />
        </Section>

        <Section title="Your rights">
            <p>
                You can ask to see the personal data we hold about you, have it corrected or deleted, restrict or
                object to how we use it, or receive a copy to take elsewhere. Email [contact email]; we will reply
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

export default PrivacyPage;
