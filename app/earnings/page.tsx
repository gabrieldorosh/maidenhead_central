import EmptyState from '../components/EmptyState';

import getCurrentUser from '../actions/getCurrentUser';
import { getCleaningFee } from '../libs/cleaningSchedule';
import { SERVICE_FEE_RATE } from '../libs/earnings';
import { getYearEarnings, readYearAndHome, YearHomeParams } from '../libs/earnings.server';
import EarningsClient from './EarningsClient';
import PageLoader from '@/app/components/PageLoader';
import quickPage from '@/app/components/quickPage';

export const dynamic = 'force-dynamic';

interface Props {
    searchParams: Promise<YearHomeParams>;
}

// Admin overview of booking revenue, nights and occupancy (#79)
const EarningsPage = async ({ searchParams }: Props) => {
    const currentUser = await getCurrentUser();
    if (!currentUser?.isAdmin) {
        return (
            <EmptyState title="You don't have access to this page" subtitle="Only admins can see earnings." />
        );
    }

    const { year, thisYear, homes, selectedHome, listingIds } = await readYearAndHome(await searchParams);

    return (
        <EarningsClient
            earnings={await getYearEarnings(year, listingIds)}
            homes={homes}
            selectedHome={selectedHome}
            thisYear={thisYear}
            cleaningFee={getCleaningFee()}
            serviceFeeRate={SERVICE_FEE_RATE}
        />
    );
};

export default quickPage(EarningsPage, <PageLoader />);
