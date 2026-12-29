import axios from 'axios';
import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useRouter } from 'next/navigation';

import { errorMessage } from '@/app/libs/errorMessage';
import { SafeListing } from '@/app/types';

interface SaveOptions {
    done: string; // what to say when it worked
    failed: string; // and when it didn't, if the server gives no reason
    onSaved?: (listing: SafeListing) => void | Promise<void>;
}

/** Saves some of a home's settings and says how it went. `save` answers whether it worked. */
export function useSaveListing(listingId: string) {
    const router = useRouter();
    const [saving, setSaving] = useState(false);

    const save = async (changes: object, { done, failed, onSaved }: SaveOptions) => {
        setSaving(true);
        try {
            const { data } = await axios.patch<SafeListing>(`/api/listings/${listingId}`, changes);
            toast.success(done);
            await onSaved?.(data);
            router.refresh();
            return true;
        } catch (error) {
            toast.error(errorMessage(error, failed));
            return false;
        } finally {
            setSaving(false);
        }
    };
    return { save, saving };
}
