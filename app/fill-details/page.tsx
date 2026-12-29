import getCurrentUser from '../actions/getCurrentUser';
import Container from '../components/Container';
import EmptyState from '../components/EmptyState';
import PageLoader from '../components/PageLoader';
import PageHeader from '../components/account/PageHeader';
import quickPage from '../components/quickPage';
import prisma from '../libs/prismadb';
import FillDetails from './FillDetails';
import { HOMES, planHome } from './plan';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Fill in details', robots: { index: false } };

// One-off page for hosts: fills in each home's beds, access, house rules and new
// description. Remove it, and api/fill-details, once it has been used.
const FillDetailsPage = async () => {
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
    const homes = HOMES.flatMap(({ id, name, path, details }) => {
        const listing = listings.find((item) => item.id === id);
        return listing ? [{ name, path, ...planHome(listing, details) }] : [];
    });
    const waiting = homes.filter(({ summary }) => summary.length > 0);
    const leftAlone = homes.filter(({ changedRules }) => changedRules.length > 0);

    return (
        <Container>
            <PageHeader title="Fill in details" subtitle="Adds the beds, access, alarms, house rules and new descriptions to the homes' pages." />
            <div className="max-w-[680px] leading-relaxed text-slate-700">
                {waiting.map(({ path, name, summary }) => (
                    <section key={path} className="mb-5">
                        <h2 className="font-semibold text-ink">{name}</h2>
                        <ul className="mt-1 list-disc space-y-1 pl-5">
                            {summary.map((line) => <li key={line}>{line}</li>)}
                        </ul>
                    </section>
                ))}
                {leftAlone.map(({ path, name, changedRules }) => (
                    <p key={path} className="mb-5">
                        <strong className="font-semibold text-ink">{name}&apos;s house rules will stay as they are</strong>, because these lines have changed since the new ones were written: {changedRules.join(' ')}
                    </p>
                ))}
                {waiting.length === 0 ? (
                    <p>Nothing to do: the details are already filled in.</p>
                ) : (
                    <>
                        <p className="mb-6">Guests see the change straight away. You can edit all of it afterwards on each home&apos;s Manage page.</p>
                        <FillDetails homes={waiting.map(({ name, path }) => ({ name, path }))} />
                    </>
                )}
            </div>
        </Container>
    );
};

export default quickPage(FillDetailsPage, <PageLoader />);
