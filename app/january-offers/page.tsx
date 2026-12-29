import getCurrentUser from '../actions/getCurrentUser';
import Container from '../components/Container';
import EmptyState from '../components/EmptyState';
import PageLoader from '../components/PageLoader';
import PageHeader from '../components/account/PageHeader';
import quickPage from '../components/quickPage';
import prisma from '../libs/prismadb';
import AddOffers from './AddOffers';
import { LABEL, PLAN, withJanuary } from './plan';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'January offers', robots: { index: false } };

const day = (date: string) => Number(date.slice(-2));

// One-off page for hosts: copies Airbnb's January offers to the website.
// Remove this folder once it has been used.
const JanuaryOffersPage = async () => {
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
        where: { id: { in: PLAN.map(({ id }) => id) } },
        select: { id: true, price: true, discounts: true },
    });
    // Only homes still on the price this was worked out from, and without the offers
    const homes = PLAN.flatMap((plan) => {
        const now = listings.find(({ id }) => id === plan.id);
        return now && now.price === plan.price && !now.discounts.some(({ label }) => label === LABEL) ? [{ plan, now }] : [];
    });

    return (
        <Container>
            <PageHeader title="January offers" subtitle="The same nights as on Airbnb. The website then takes 5% off." />
            <div className="max-w-[680px] leading-relaxed text-slate-700">
                {homes.length === 0 ? (
                    <p>Nothing to do: the offers are already on, or the homes&apos; prices have changed.</p>
                ) : (
                    <>
                        {homes.map(({ plan, now }) => {
                            const monthly = now.discounts.find((d) => d.minNights === 28)?.percent;
                            return (
                                <section key={plan.id} className="mb-6">
                                    <h2 className="mb-1 font-bold text-ink">{plan.name}</h2>
                                    <ul className="list-disc space-y-1 pl-5">
                                        {plan.offers.map(({ startDate, endDate, percent, minNights }) => (
                                            <li key={`${startDate}-${minNights}`}>
                                                Nights from {day(startDate)} to {day(endDate)} January: <strong className="font-semibold text-ink">{percent}% off</strong>
                                                {minNights && `, for stays of ${minNights}+ nights`}
                                            </li>
                                        ))}
                                        {monthly !== plan.monthly && <li>Monthly discount: {plan.monthly}%, now {monthly ?? 0}%</li>}
                                    </ul>
                                </section>
                            );
                        })}
                        <p className="mb-6">Guests see the offers straight away. Bookings already made keep their price.</p>
                        <AddOffers homes={homes.map(({ plan, now }) => ({ id: plan.id, name: plan.name, path: plan.path, data: { discounts: withJanuary(now.discounts, plan) } }))} />
                    </>
                )}
            </div>
        </Container>
    );
};

export default quickPage(JanuaryOffersPage, <PageLoader />);
