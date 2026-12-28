import { Suspense } from 'react';

// Long enough for the database, short enough that nobody notices the wait
const QUICK_MS = 150;

type Shown = { content: React.ReactNode };

const Late = async ({ page }: { page: Promise<React.ReactNode> }) => <>{await page}</>;

/**
 * Shows a page as soon as it is ready, and its placeholder only when that takes
 * a while. React keeps a placeholder up for at least 300 ms once it is shown,
 * so a loading.tsx file made pages that were ready in 30 ms wait ten times
 * longer. Use this in place of loading.tsx.
 */
export default function quickPage<Props>(
    Page: (props: Props) => Promise<React.ReactNode>,
    placeholder: React.ReactNode,
) {
    return async function QuickPage(props: Props) {
        const page = Page(props);
        let timer: ReturnType<typeof setTimeout> | undefined;
        const slow = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), QUICK_MS); });
        try {
            const ready = await Promise.race([page.then((content): Shown => ({ content })), slow]);
            return ready ? <>{ready.content}</> : <Suspense fallback={placeholder}><Late page={page} /></Suspense>;
        } finally {
            clearTimeout(timer);
        }
    };
}
