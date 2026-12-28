import { useCallback, useState } from 'react';

// Copies text, then says so for two seconds (shown by CopyTick).
// The copy fails when the browser doesn't allow it.
export function useCopied() {
    const [copied, setCopied] = useState(false);
    const copy = useCallback(async (value: string): Promise<boolean> => {
        try {
            await navigator.clipboard.writeText(value);
        } catch {
            return false;
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        return true;
    }, []);
    return { copied, copy };
}
