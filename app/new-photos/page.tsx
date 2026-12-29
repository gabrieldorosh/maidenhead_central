import getCurrentUser from '../actions/getCurrentUser';
import Container from '../components/Container';
import EmptyState from '../components/EmptyState';
import PageLoader from '../components/PageLoader';
import PageHeader from '../components/account/PageHeader';
import quickPage from '../components/quickPage';
import prisma from '../libs/prismadb';
import NewPhotos, { HomePlan } from './NewPhotos';
import plan from './plan.json';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'New photos', robots: { index: false } };

const NAMES: Record<string, [string, string]> = {
    stonefield: ['Stonefield Park', '/listings/stonefield-park'],
    hightown: ['High Town Road', '/listings/high-town-road'],
    edith: ['Edith Road', '/listings/edith-road'],
};

// One-off page for hosts: swaps in the straightened photos in their new order.
// Remove it, and api/new-photos, once it has been used.
const NewPhotosPage = async () => {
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

    const homes = Object.entries(plan).map(([key, home]) => ({ ...home, key, name: NAMES[key][0], path: NAMES[key][1] }));
    const listings = await prisma.listing.findMany({
        where: { id: { in: homes.map(({ id }) => id) } },
        select: { id: true, imageSrc: true, images: true },
    });
    // Only homes whose photos are still the ones the new order was made from
    const waiting = homes.filter(({ id, current }) => {
        const listing = listings.find((item) => item.id === id);
        const now = listing && Array.from(new Set([listing.imageSrc, ...listing.images]));
        return now?.length === current.length && now.every((src, i) => src === current[i]);
    });

    return (
        <Container>
            <PageHeader title="New photos" subtitle="Straightened, in room order, and with the repeats and weaker photos taken off." />
            <div className="max-w-[680px] leading-relaxed text-slate-700">
                {waiting.length === 0 ? (
                    <p>Nothing to do: the homes&apos; photos have already changed.</p>
                ) : (
                    <>
                        <ul className="mb-4 list-disc space-y-1 pl-5">
                            {waiting.map(({ key, name, current, photos }) => (
                                <li key={key}><strong className="font-semibold text-ink">{name}:</strong> {current.length} photos now, {photos.length} after ({current.length - photos.length} taken off)</li>
                            ))}
                        </ul>
                        <p className="mb-6">Guests see the change straight away. The old photos are kept, so any of them can be put back.</p>
                        <NewPhotos homes={waiting.map(({ key, id, name, path, photos }): HomePlan => ({ key, id, name, path, photos }))} />
                    </>
                )}
            </div>
        </Container>
    );
};

export default quickPage(NewPhotosPage, <PageLoader />);
