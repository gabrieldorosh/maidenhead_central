import { useSyncExternalStore } from 'react';

import { ukToday } from '@/app/libs/hostBookings';

const CHECK_EVERY_MS = 30_000;

// Timers are paused or slowed in background tabs, so also check when the
// guest comes back to the page
function subscribe(onChange: () => void) {
    const timer = setInterval(onChange, CHECK_EVERY_MS);
    document.addEventListener('visibilitychange', onChange);
    window.addEventListener('focus', onChange);
    window.addEventListener('pageshow', onChange);
    return () => {
        clearInterval(timer);
        document.removeEventListener('visibilitychange', onChange);
        window.removeEventListener('focus', onChange);
        window.removeEventListener('pageshow', onChange);
    };
}

const today = () => ukToday();

// Today in the UK as YYYY-MM-DD, kept current in a tab left open overnight
export default function useUkToday(): string {
    return useSyncExternalStore(subscribe, today, today);
}
