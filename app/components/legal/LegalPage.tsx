import Container from '../Container';
import { CONTACT_EMAIL } from '@/app/libs/contact';

// Shared layout for the privacy policy and terms (#67).

// Set LEGAL_DRAFT back to true while a document has unresolved changes: the
// pages then show a banner and ask search engines not to index them.
export const LEGAL_DRAFT = false;

// Who guests contract with, named in both documents
export const BUSINESS_NAME = 'Ivan Dorosh, a sole trader trading as Maidenhead Central';
export const BUSINESS_ADDRESS = '11 Edith Road, Maidenhead, SL6 5DY';
// A real inbox someone reads (booking emails come from a no-reply address)
export const LEGAL_CONTACT_EMAIL = CONTACT_EMAIL || 'ind@dorosh.co.uk';
export const UPDATED = '18 December 2026';

export const Mail: React.FC = () => (
    <a href={`mailto:${LEGAL_CONTACT_EMAIL}`} className="underline">{LEGAL_CONTACT_EMAIL}</a>
);

export const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <section className="mt-8">
        <h2 className="mb-3 text-xl font-extrabold tracking-tight text-ink">{title}</h2>
        <div className="flex flex-col gap-3 text-neutral-700 leading-relaxed">{children}</div>
    </section>
);

export const List: React.FC<{ items: React.ReactNode[] }> = ({ items }) => (
    <ul className="list-disc pl-6 flex flex-col gap-1">
        {items.map((item, i) => <li key={i}>{item}</li>)}
    </ul>
);

const LegalPage: React.FC<{ title: string; updated: string; children: React.ReactNode }> = ({ title, updated, children }) => (
    <Container>
        <article className="mx-auto mb-16 max-w-[68ch] py-10">
            {LEGAL_DRAFT && (
                <div className="mb-6 rounded-xl border border-amber-300 p-4 bg-amber-50 text-amber-800 text-sm">
                    Draft: this document has not been finalised yet.
                </div>
            )}
            <h1 className="section-title text-3xl leading-tight text-ink md:text-4xl">{title}</h1>
            <p className="text-sm text-neutral-500 mt-2">Last updated: {updated}</p>
            {children}
        </article>
    </Container>
);

export default LegalPage;
