import { format } from 'date-fns';

import { toCalendarDay } from '../libs/stayDates';

// Stay dates as the Bookings page writes them

export const formatDay = (iso: string, pattern: string) => format(toCalendarDay(iso), pattern);

export const dateRange = (start: string, end: string) => {
    const sameYear = toCalendarDay(start).getFullYear() === toCalendarDay(end).getFullYear();
    return `${formatDay(start, sameYear ? 'EEE d MMM' : 'EEE d MMM yyyy')} – ${formatDay(end, 'EEE d MMM yyyy')}`;
};

// In UK time wherever it's read, so the server and the browser agree
const dayAndMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/London' });
export const formatMoment = (iso: string) => dayAndMonth.format(new Date(iso));
