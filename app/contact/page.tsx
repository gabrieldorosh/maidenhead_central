import InfoPage, { InfoSection } from '../components/InfoPage';
import { CONTACT_EMAIL, CONTACT_PHONE } from '../libs/contact';

export const metadata = { title: 'Contact us | Maidenhead Central' };

const link = 'font-semibold text-primary underline';

const ContactPage = () => (
    <InfoPage title="Contact us" intro="We're a small family business. Get in touch and we'll get back to you.">
        <InfoSection title="Already booked or sent a request?">
            <p>Reply to any email from us. It comes straight to us.</p>
        </InfoSection>
        {(CONTACT_EMAIL || CONTACT_PHONE) && (
            <InfoSection title="Email or call">
                {CONTACT_EMAIL && <p>Email: <a className={link} href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>}
                {CONTACT_PHONE && <p>Phone: <a className={link} href={`tel:${CONTACT_PHONE.replace(/\s/g, '')}`}>{CONTACT_PHONE}</a></p>}
            </InfoSection>
        )}
    </InfoPage>
);

export default ContactPage;
