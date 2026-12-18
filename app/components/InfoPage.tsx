import Container from './Container';

// Simple text page for guest help (FAQs, check-in help, contact)
export const InfoSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <section className="mt-8">
        <h2 className="mb-2 text-xl font-extrabold tracking-tight text-ink">{title}</h2>
        <div className="flex flex-col gap-3 leading-relaxed text-neutral-700">{children}</div>
    </section>
);

const InfoPage: React.FC<{ title: string; intro: string; children: React.ReactNode }> = ({ title, intro, children }) => (
    <Container>
        <article className="mx-auto max-w-[68ch] py-10">
            <h1 className="section-title text-3xl leading-tight text-ink md:text-4xl">{title}</h1>
            <p className="mt-3 text-lg text-neutral-600">{intro}</p>
            {children}
        </article>
    </Container>
);

export default InfoPage;
