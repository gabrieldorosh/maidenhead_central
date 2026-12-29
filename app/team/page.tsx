import EmptyState from '../components/EmptyState';

import getCurrentUser from '../actions/getCurrentUser';
import TeamClient from './TeamClient';
import PageLoader from '@/app/components/PageLoader';
import quickPage from '@/app/components/quickPage';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Team' };

const TeamPage = async () => {
    const currentUser = await getCurrentUser();

    if (!currentUser?.isAdmin) {
        return (
            <EmptyState title="You don't have access to this page" subtitle="Only admins can manage the team." />
        );
    }

    return (
        <TeamClient />
    );
};

export default quickPage(TeamPage, <PageLoader />);
