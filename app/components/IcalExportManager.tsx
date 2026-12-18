'use client';

import axios from 'axios';
import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';

import Button from './Button';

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

    useEffect(() => {
        setOrigin(window.location.origin);
    }, []);

    const exportUrl = token ? `${origin}/api/calendar/export/${token}.ics` : '';

    const generate = async () => {
        if (token && !window.confirm(
            'Reset the link? The old link will stop working, so you will need to paste the new one into Airbnb and any other platform.'
        )) {
            return;
        }

        setIsLoading(true);
        try {
            const response = await axios.post(`/api/listings/${listingId}/ical-export`);
            setToken(response.data.icalExportToken);
            toast.success(token ? 'Export link reset' : 'Export link created');
        } catch (error: any) {
            toast.error(error.response?.data?.error || 'Failed to create export link');
        } finally {
            setIsLoading(false);
        }
    };

    const disable = async () => {
        if (!window.confirm('Turn off the export? Platforms using the link will stop seeing website bookings.')) {
            return;
        }

        setIsLoading(true);
        try {
            await axios.delete(`/api/listings/${listingId}/ical-export`);
            setToken(null);
            toast.success('Export turned off');
        } catch (error: any) {
            toast.error(error.response?.data?.error || 'Failed to turn off export');
        } finally {
            setIsLoading(false);
        }
    };

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(exportUrl);
            toast.success('Link copied');
        } catch {
            toast.error('Could not copy; select the link and copy it manually');
        }
    };

    return (
        <div className="space-y-4 rounded-2xl border border-line p-5">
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
                        className="w-full rounded-xl border border-line bg-band p-3 font-mono text-sm"
                    />
                    <div className="flex gap-3">
                        <Button small label="Copy link" onClick={copy} disabled={isLoading} />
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
        </div>
    );
};

export default IcalExportManager;
