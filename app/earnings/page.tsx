import EmptyState from '../components/EmptyState';
import ClientOnly from '../components/ClientOnly';

import getCurrentUser from '../actions/getCurrentUser';
import { getCleaningFee } from '../libs/cleaningSchedule';
import { SERVICE_FEE_RATE } from '../libs/earnings';
import { getYearEarnings, readYearAndHome, YearHomeParams } from '../libs/earnings.server';
import EarningsClient from './EarningsClient';

export const dynamic = 'force-dynamic';

interface Props {
    searchParams: Promise<YearHomeParams>;
}

// Admin overview of booking revenue, nights and occupancy (#79)
const EarningsPage = async ({ searchParams }: Props) => {
    const currentUser = await getCurrentUser();
    if (!currentUser?.isAdmin) {
        return (
            <ClientOnly>
                <EmptyState title="You don't have access to this page" subtitle="Only admins can see earnings." />
            </ClientOnly>
        );
    }

    const { year, thisYear, homes, selectedHome, listingIds } = await readYearAndHome(await searchParams);

    return (
        <ClientOnly>
            <EarningsClient
                earnings={await getYearEarnings(year, listingIds)}
                homes={homes}
                selectedHome={selectedHome}
                thisYear={thisYear}
                cleaningFee={getCleaningFee()}
                serviceFeeRate={SERVICE_FEE_RATE}
            />
        </ClientOnly>
    );
};

export default EarningsPage;
