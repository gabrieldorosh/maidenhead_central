'use client';

import axios from 'axios';
import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';

import { useConfirm } from '../hooks/useConfirm';
import { useCopied } from '../hooks/useCopied';
import Button from './Button';
import CopyTick from './CopyTick';
import { errorMessage } from '@/app/libs/errorMessage';

interface IcalExportManagerProps {
    listingId: string;
    currentToken?: string | null;
}

const IcalExportManager: React.FC<IcalExportManagerProps> = ({
    listingId,
    currentToken,
}) => {
    const [token, setToken] = useState(currentToken || null);
    const [origin, setOrigin] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const { ask, popup } = useConfirm();

    useEffect(() => {
        setOrigin(window.location.origin);
    }, []);

    const exportUrl = token ? `${origin}/api/calendar/export/${token}.ics` : '';

    const generate = async () => {
        if (token && !await ask({
            title: 'Reset the link?',
            body: 'The old link will stop working, so you will need to paste the new one into Airbnb and any other platform.',
            action: 'Reset link',
            keep: 'Keep this link',
        })) {
            return;
        }

        setIsLoading(true);
        try {
            const response = await axios.post(`/api/listings/${listingId}/ical-export`);
            setToken(response.data.icalExportToken);
            toast.success(token ? 'Export link reset' : 'Export link created');
        } catch (error) {
            toast.error(errorMessage(error, 'Failed to create export link'));
        } finally {
            setIsLoading(false);
        }
    };

    const disable = async () => {
        if (!await ask({
            title: 'Turn off the export?',
            body: 'Airbnb and any other platform using the link will stop seeing website bookings.',
            action: 'Turn off',
            keep: 'Keep it on',
        })) {
            return;
        }

        setIsLoading(true);
        try {
            await axios.delete(`/api/listings/${listingId}/ical-export`);
            setToken(null);
            toast.success('Export turned off');
        } catch (error) {
            toast.error(errorMessage(error, 'Failed to turn off export'));
        } finally {
            setIsLoading(false);
        }
    };

    const { copied, copy } = useCopied();
    const copyLink = async () => {
        if (!await copy(exportUrl)) toast.error('Could not copy; select the link and copy it manually');
    };

    return (
        <div className="space-y-4">
            <div>
                <h3 className="mb-1 text-lg font-bold text-ink">Send website bookings to Airbnb</h3>
                <p className="text-sm text-slate-600">
                    Paste this link into Airbnb's calendar import setting (and any other platform)
                    so dates booked on this website are blocked there. Keep it private: anyone with the link
                    can see which dates are booked (no guest details).
                </p>
            </div>

            {token ? (
                <>
                    <input
                        readOnly
                        value={exportUrl}
                        onFocus={(e) => e.target.select()}
                        className="w-full rounded-xl border border-field bg-band p-3 font-mono text-sm"
                    />
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        <div className="col-span-2 sm:col-span-1">
                            <Button small label="Copy link" mark={<CopyTick copied={copied} />} onClick={copyLink} disabled={isLoading} />
                        </div>
                        <Button small outline label="Reset link" onClick={generate} disabled={isLoading} />
                        <Button small outline label="Turn off" onClick={disable} disabled={isLoading} />
                    </div>
                </>
            ) : (
                <Button
                    small
                    label={isLoading ? 'Creating...' : 'Create export link'}
                    onClick={generate}
                    disabled={isLoading}
                />
            )}
            {popup}
        </div>
    );
};

export default IcalExportManager;
