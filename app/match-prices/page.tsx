import getCurrentUser from '../actions/getCurrentUser';
import Container from '../components/Container';
import EmptyState from '../components/EmptyState';
import PageLoader from '../components/PageLoader';
import PageHeader from '../components/account/PageHeader';
import quickPage from '../components/quickPage';
import { formatPounds } from '../libs/money';
import prisma from '../libs/prismadb';
import MatchPrices from './MatchPrices';
import { newDiscounts, PLAN, stayPercent } from './plan';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'New prices', robots: { index: false } };

// One-off page for hosts: matches two homes' prices to Airbnb's.
// Remove this folder once it has been used.
const MatchPricesPage = async () => {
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
        select: { id: true, price: true, cleaningFee: true, discounts: true },
    });
    // Only homes still on the prices this was worked out from
    const homes = PLAN.flatMap((plan) => {
        const now = listings.find(({ id }) => id === plan.id);
        return now && now.price === plan.was && !now.cleaningFee ? [{ plan, now }] : [];
    });

    return (
        <Container>
            <PageHeader title="New prices" subtitle="The same as Airbnb. The website then takes 5% off, cleaning included." />
            <div className="max-w-[680px] leading-relaxed text-slate-700">
                {homes.length === 0 ? (
                    <p>Nothing to do: the homes&apos; prices have already changed.</p>
                ) : (
                    <>
                        {homes.map(({ plan, now }) => (
                            <table key={plan.id} className="mb-6 w-full text-left text-sm">
                                <caption className="mb-1 text-left text-base font-bold text-ink">{plan.name}</caption>
                                <thead>
                                    <tr className="border-b border-line text-slate-600">
                                        <th scope="col" className="py-2 font-semibold"><span className="sr-only">Setting</span></th>
                                        <th scope="col" className="py-2 font-semibold">Now</th>
                                        <th scope="col" className="py-2 font-semibold">New</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {[
                                        ['Price per night', formatPounds(now.price), formatPounds(plan.price)],
                                        ['Cleaning fee', 'None', formatPounds(plan.cleaningFee)],
                                        ['7 nights or more', `${stayPercent(now.discounts, 7)}% off`, `${plan.weekly}% off`],
                                        ['28 nights or more', `${stayPercent(now.discounts, 28)}% off`, `${plan.monthly}% off`],
                                    ].map(([label, before, after]) => (
                                        <tr key={label} className="border-b border-line">
                                            <th scope="row" className="py-2 font-normal">{label}</th>
                                            <td className="py-2">{before}</td>
                                            <td className="py-2 font-semibold text-ink">{after}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ))}
                        <p className="mb-6">Guests see the new prices straight away. Bookings already made keep their price.</p>
                        <MatchPrices
                            homes={homes.map(({ plan: { id, name, path, price, cleaningFee, weekly, monthly }, now }) => ({
                                id, name, path, data: { price, cleaningFee, discounts: newDiscounts(now.discounts, weekly, monthly) },
                            }))}
                        />
                    </>
                )}
            </div>
        </Container>
    );
};

export default quickPage(MatchPricesPage, <PageLoader />);
