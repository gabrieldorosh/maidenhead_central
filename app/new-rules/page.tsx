import getCurrentUser from '../actions/getCurrentUser';
import Container from '../components/Container';
import EmptyState from '../components/EmptyState';
import PageLoader from '../components/PageLoader';
import PageHeader from '../components/account/PageHeader';
import quickPage from '../components/quickPage';
import prisma from '../libs/prismadb';
import NewRules from './NewRules';
import { HOMES, planHome } from './plan';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'New rules', robots: { index: false } };

// One-off page for hosts: adds the house rules, access note and charge confirmed on 29 December 2026.
// Remove it, and api/new-rules, once it has been used.
const NewRulesPage = async () => {
    const currentUser = await getCurrentUser();
    if (!currentUser?.isAdmin) {
        return (
            <EmptyState
                title={currentUser ? 'Only hosts can see this page' : 'Log in to see this page'}
                subtitle="This page is part of the hosting area."
                showLogin={!currentUser}
                compact={!!currentUser}
            />
        );
    }

    const listings = await prisma.listing.findMany({
        where: { id: { in: HOMES.map(({ id }) => id) } },
        include: { guestInfo: true },
    });
    const homes = HOMES.flatMap(({ id, name, path, add }) => {
        const listing = listings.find((item) => item.id === id);
        return listing ? [{ name, path, ...planHome(listing, add) }] : [];
    });
    const waiting = homes.filter(({ summary }) => summary.length > 0);

    return (
        <Container>
            <PageHeader title="New rules" subtitle="Adds these lines to the homes' pages. Nothing already there is changed." />
            <div className="max-w-[680px] leading-relaxed text-slate-700">
                {waiting.map(({ path, name, summary }) => (
                    <section key={path} className="mb-5">
                        <h2 className="font-semibold text-ink">{name}</h2>
                        <ul className="mt-1 list-disc space-y-1 pl-5">
                            {summary.map((line) => <li key={line}>{line}</li>)}
                        </ul>
                    </section>
                ))}
                {waiting.length === 0 ? (
                    <p>Nothing to do: these are already on the homes&apos; pages.</p>
                ) : (
                    <>
                        <p className="mb-6">Guests see the change straight away. You can edit all of it afterwards on each home&apos;s Manage page.</p>
                        <NewRules homes={waiting.map(({ name, path }) => ({ name, path }))} />
                    </>
                )}
            </div>
        </Container>
    );
};

export default quickPage(NewRulesPage, <PageLoader />);
