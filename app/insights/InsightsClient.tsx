'use client';

import Link from 'next/link';

import Container from '../components/Container';
import PageHeader from '../components/account/PageHeader';
import SlidingMark from '../components/SlidingMark';
import BookingsView, { BookingsViewProps } from './BookingsView';
import WebsiteView, { WebsiteViewProps } from './WebsiteView';

type InsightsClientProps =
    | { view: 'website'; website: WebsiteViewProps }
    | { view: 'bookings'; bookings: BookingsViewProps };

const TABS = [['website', 'Website'], ['bookings', 'Bookings']] as const;

const InsightsClient: React.FC<InsightsClientProps> = (props) => {
    const { selectedHome } = props.view === 'website' ? props.website : props.bookings;
    return (
        <Container>
            <PageHeader title="Analytics" />
            <nav aria-label="Analytics" className="relative mb-6 flex gap-6 border-b border-line">
                {TABS.map(([view, label]) => (
                    <Link
                        key={view}
                        href={`/insights?view=${view}${selectedHome ? `&home=${selectedHome}` : ''}`}
                        aria-current={props.view === view ? 'page' : undefined}
                        className="inline-flex min-h-[44px] items-center font-semibold text-slate-600 transition hover:text-ink aria-[current=page]:text-primary"
                    >
                        {label}
                    </Link>
                ))}
                <SlidingMark className="-bottom-px h-0.5 bg-primary" />
            </nav>
            {props.view === 'website' ? <WebsiteView {...props.website} /> : <BookingsView {...props.bookings} />}
        </Container>
    );
};

export default InsightsClient;
