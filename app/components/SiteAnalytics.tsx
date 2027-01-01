'use client';

import { useCallback } from 'react';
import { Analytics, type BeforeSendEvent } from '@vercel/analytics/next';

import { isCountingOff } from '../libs/visitCounting';

// Payment and review links are private to the guest, so those pages aren't
// counted. Nor are hosts and cleaners, or visitors who have turned it off.
const SiteAnalytics: React.FC<{ isTeam: boolean }> = ({ isTeam }) => {
    const beforeSend = useCallback((event: BeforeSendEvent) => (
        isTeam || isCountingOff() || /^\/(pay|review)\//.test(new URL(event.url).pathname) ? null : event
    ), [isTeam]);

    return <Analytics beforeSend={beforeSend} />;
};

export default SiteAnalytics;
