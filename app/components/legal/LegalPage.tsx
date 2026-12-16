import Container from '../Container';

// Shared layout for the privacy policy and terms (#67).

// Both documents are drafts until the owner (and ideally a solicitor) has
// reviewed them and filled in every [bracketed] placeholder. While this is
// true the pages show a banner and ask search engines not to index them.
export const LEGAL_DRAFT = true;

export const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <section className="mt-8">
        <h2 className="text-xl font-semibold mb-3">{title}</h2>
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
        <article className="max-w-3xl mx-auto py-10 mb-16">
            {LEGAL_DRAFT && (
                <div className="mb-6 p-4 rounded-lg border border-amber-300 bg-amber-50 text-amber-800 text-sm">
                    Draft: this document has not been finalised yet.
                </div>
            )}
            <h1 className="text-3xl font-bold">{title}</h1>
            <p className="text-sm text-neutral-500 mt-2">Last updated: {updated}</p>
            {children}
        </article>
    </Container>
);

export default LegalPage;
