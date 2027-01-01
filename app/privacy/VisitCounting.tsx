'use client';

import { useState, useSyncExternalStore } from 'react';

import { isCountingOff, setCountingOff } from '../libs/visitCounting';

const subscribe = (onChange: () => void) => {
    window.addEventListener('storage', onChange);
    window.addEventListener('visit-counting', onChange);
    return () => {
        window.removeEventListener('storage', onChange);
        window.removeEventListener('visit-counting', onChange);
    };
};

// Turns visitor statistics off or on for this browser
const VisitCounting = () => {
    const off = useSyncExternalStore(subscribe, isCountingOff, () => false);
    const [failed, setFailed] = useState(false);

    const change = () => {
        setFailed(!setCountingOff(!off));
        window.dispatchEvent(new Event('visit-counting'));
    };

    return (
        <div>
            <label className="flex min-h-[44px] cursor-pointer items-center gap-3 font-semibold text-ink">
                <input type="checkbox" checked={!off} onChange={change} className="h-5 w-5 accent-primary" />
                Count my visits on this browser
            </label>
            <p role="status" className="text-sm">
                {failed ? 'Your browser blocks saved choices, so we can’t remember this.' : off ? 'Your visits aren’t counted.' : ''}
            </p>
        </div>
    );
};

export default VisitCounting;
