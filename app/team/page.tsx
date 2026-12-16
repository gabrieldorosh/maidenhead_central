import EmptyState from '../components/EmptyState';
import ClientOnly from '../components/ClientOnly';

import getCurrentUser from '../actions/getCurrentUser';
import TeamClient from './TeamClient';

export const dynamic = 'force-dynamic';

const TeamPage = async () => {
    const currentUser = await getCurrentUser();

    if (!currentUser?.isAdmin) {
        return (
            <ClientOnly>
                <EmptyState title="Unauthorized" subtitle="Only admins can manage the team." />
            </ClientOnly>
        );
    }

    return (
        <ClientOnly>
            <TeamClient />
        </ClientOnly>
    );
};

export default TeamPage;
