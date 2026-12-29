'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import axios from 'axios';
import { useRouter } from 'next/navigation';
import Button from './Button';

interface IcsUrlManagerProps {
    listingId: string;
    currentIcsUrl?: string;
    onUpdate?: (newUrl: string | null) => void;
}

const IcsUrlManager: React.FC<IcsUrlManagerProps> = ({
    listingId,
    currentIcsUrl = '',
    onUpdate
}) => {
    const router = useRouter();
    const [icsUrl, setIcsUrl] = useState(currentIcsUrl);
    const [isLoading, setIsLoading] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const [isForceResyncing, setIsForceResyncing] = useState(false);
    const [showForceResyncConfirm, setShowForceResyncConfirm] = useState(false);
    const [showAdvancedOptions, setShowAdvancedOptions] = useState(false);

    const getApiErrorMessage = (error: unknown, fallbackMessage: string) => {
        if (axios.isAxiosError<{ error?: string }>(error)) {
            return error.response?.data?.error || fallbackMessage;
        }

        return fallbackMessage;
    };

    const handleSave = async () => {
        setIsLoading(true);
        
        try {
            await axios.patch(`/api/listings/${listingId}/ics`, {
                icsUrl: icsUrl.trim() || null
            });
            
            toast.success('Calendar link saved');
            onUpdate?.(icsUrl.trim() || null);
        } catch (error: unknown) {
            toast.error(getApiErrorMessage(error, 'Couldn\'t save the calendar link'));
        } finally {
            setIsLoading(false);
        }
    };

    const handleForceResyncConfirm = () => {
        setShowForceResyncConfirm(false);
        handleSync(true);
    };

    const handleSync = async (forceResync = false) => {
        if (!icsUrl.trim()) {
            toast.error('Save a calendar link first');
            return;
        }

        if (forceResync) {
            setIsForceResyncing(true);
        } else {
            setIsSyncing(true);
        }
        
        try {
            const response = await axios.post('/api/calendar/sync', {
                listingId,
                forceResync
            });
            
            const result = response.data.result;
            if (forceResync) {
                toast.success(`Re-imported: ${result.deleted} cleared, ${result.created} imported`);
            } else {
                toast.success(`Calendar synced: ${result.created} new, ${result.updated} changed, ${result.deleted} removed`);
            }
        } catch (error: unknown) {
            toast.error(getApiErrorMessage(error, 'Couldn\'t sync the calendar'));
        } finally {
            // Show the new sync status on the page
            router.refresh();
            if (forceResync) {
                setIsForceResyncing(false);
            } else {
                setIsSyncing(false);
            }
        }
    };

    const validateUrl = (url: string) => {
        if (!url) return true;
        try {
            // The server checks the host against its allow-list.
            return new URL(url.trim()).protocol === 'https:';
        } catch {
            return false;
        }
    };

    const isValidUrl = validateUrl(icsUrl);

    return (
        <div className="space-y-4">
            <div>
                <h3 className="mb-1 text-lg font-bold text-ink">Import Airbnb bookings</h3>
                <p className="text-sm text-slate-600 mb-4">
                    Paste your Airbnb calendar link.
                </p>
            </div>

            <div>
                <label htmlFor="icsUrl" className="mb-2 block text-sm font-medium text-slate-700">
                    Calendar link
                </label>
                <input
                    id="icsUrl"
                    type="url"
                    value={icsUrl}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setIcsUrl(e.target.value)}
                    placeholder="https://example.com/calendar.ics"
                    disabled={isLoading}
                    className="
                        w-full
                        p-3
                        border
                        rounded-xl
                        outline-none
                        transition
                        disabled:opacity-70
                        disabled:cursor-not-allowed
                        border-[#e3e8f1]
                        bg-white/90
                        focus:border-primary
                    "
                />
                {icsUrl && !isValidUrl && (
                    <p role="alert" className="text-red-700 text-sm mt-1">
                        Please enter an https calendar link (Airbnb, Booking.com, Vrbo or Google Calendar)
                    </p>
                )}
            </div>

            <div className="flex gap-3">
                <Button
                    label="Save"
                    onClick={handleSave}
                    disabled={isLoading || !isValidUrl}
                />
                <Button
                    label={isSyncing ? "Syncing..." : "Sync now"}
                    onClick={() => handleSync(false)}
                    disabled={isSyncing || isForceResyncing || !icsUrl.trim() || !isValidUrl}
                    outline
                />
                {showAdvancedOptions && (
                    <Button
                        label={isForceResyncing ? "Re-importing..." : "Re-import all"}
                        onClick={() => setShowForceResyncConfirm(true)}
                        disabled={isSyncing || isForceResyncing || !icsUrl.trim() || !isValidUrl}
                        outline
                    />
                )}
            </div>

            {/* Advanced Options Toggle */}
            <div className="flex items-center justify-between">
                <div className="flex-1 space-y-1 text-xs text-slate-600">
                    {showAdvancedOptions && (
                        <p><span className="font-medium text-rose-600">Re-import all:</span> deletes every synced booking and imports them again. Only use it if something looks wrong.</p>
                    )}
                </div>
                <button
                    type="button"
                    aria-expanded={showAdvancedOptions}
                    onClick={() => setShowAdvancedOptions(!showAdvancedOptions)}
                    className="ml-4 flex min-h-[44px] items-center gap-1 text-xs font-medium text-primary hover:text-[#00367f]"
                >
                    {showAdvancedOptions ? (
                        <>
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                            </svg>
                            Fewer options
                        </>
                    ) : (
                        <>
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                            More options
                        </>
                    )}
                </button>
            </div>

            {/* Force Resync Confirmation Dialog */}
            {showForceResyncConfirm && showAdvancedOptions && (
                <div className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-4">
                    <div className="flex items-start space-x-3">
                        <div className="flex-shrink-0">
                            <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                        </div>
                        <div className="flex-1">
                            <h4 className="text-sm font-medium text-red-800">
                                Re-import every synced booking?
                            </h4>
                            <div className="mt-2 text-sm text-red-700">
                                <p>This deletes all bookings that came from the calendar and imports them again.</p>
                                <p className="mt-1 font-medium">You can&apos;t undo this.</p>
                            </div>
                        </div>
                    </div>
                    <div className="flex gap-2 justify-end">
                        <Button
                            label="Cancel"
                            onClick={() => setShowForceResyncConfirm(false)}
                            outline
                            small
                        />
                        <Button
                            label="Yes, re-import"
                            onClick={handleForceResyncConfirm}
                            small
                        />
                    </div>
                </div>
            )}

            {currentIcsUrl && (
                <div className="break-words text-sm text-slate-500">
                    <p className="break-all">
                        <span className="font-medium">Current URL:</span>{' '}
                        <span className="text-slate-500">{currentIcsUrl}</span>
                    </p>
                </div>
            )}
        </div>
    );
};

export default IcsUrlManager;
