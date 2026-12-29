'use client';

import { useCallback, useState } from 'react';

import Modal from '@/app/components/modals/Modal';

interface Question {
    title: string;
    body: React.ReactNode;
    action: string; // the button that goes ahead
    keep: string; // the button that changes nothing
}

// Asks "are you sure?" in the site's own popup. Put `popup` on the page, then
// `if (!await ask({...})) return;`
export function useConfirm() {
    const [asked, setAsked] = useState<(Question & { answer: (yes: boolean) => void }) | null>(null);
    const ask = useCallback((question: Question) =>
        new Promise<boolean>((answer) => setAsked({ ...question, answer })), []);

    const settle = (yes: boolean) => {
        asked?.answer(yes);
        setAsked(null);
    };
    const no = () => settle(false);

    const popup = (
        <Modal
            isOpen={!!asked}
            onClose={no}
            onSubmit={() => settle(true)}
            title={asked?.title}
            body={<p className="text-center text-slate-600">{asked?.body}</p>}
            actionLabel={asked?.action ?? ''}
            secondaryAction={no}
            secondaryActionLabel={asked?.keep}
            danger
        />
    );
    return { ask, popup };
}
