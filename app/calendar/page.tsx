import EmptyState from '../components/EmptyState';
import ClientOnly from '../components/ClientOnly';
import Container from '../components/Container';
import PageHeader from '../components/account/PageHeader';
import HostCalendar from '../components/account/HostCalendar';

import getCurrentUser from '../actions/getCurrentUser';
import getReservations from '../actions/getReservations';
import getListings from '../actions/getListings';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Calendar' };

// Month view of every home: website bookings, Airbnb stays, direct bookings and blocked dates
const CalendarPage = async () => {
    const currentUser = await getCurrentUser();

    if (!currentUser?.isAdmin) {
        return (
            <ClientOnly>
                <EmptyState
                    title={currentUser ? 'Only hosts can see the calendar' : 'Log in to see this page'}
                    subtitle="This page is part of the hosting area."
                    showLogin={!currentUser}
                    compact={!!currentUser}
                />
            </ClientOnly>
        );
    }

    const [reservations, allListings] = await Promise.all([
        getReservations({ authorId: currentUser.id, isAdmin: true }),
        getListings({}, { includeHidden: true }),
    ]);

    // Every home gets a row, even with nothing booked (archived ones don't)
    const rows = new Map(
        allListings
            .filter((listing) => listing.visibility !== 'archived')
            .map(({ id, title }) => [id, { id, title }])
    );
    reservations.forEach((r) => {
        if (!rows.has(r.listingId)) rows.set(r.listingId, { id: r.listingId, title: r.listing.title });
    });

    return (
        <ClientOnly>
            <Container>
                <PageHeader
                    title="Calendar"
                    subtitle="Every home, month by month. Block dates or add a booking taken by phone from the home's page."
                />
                <HostCalendar listings={[...rows.values()]} reservations={reservations} />
            </Container>
        </ClientOnly>
    );
};

export default CalendarPage;
