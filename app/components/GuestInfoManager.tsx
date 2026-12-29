'use client';

import axios from 'axios';
import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';

import Button from './Button';

type Info = {
    address: string;
    checkInTime: string;
    checkOutTime: string;
    arrivalInstructions: string;
    houseRules: string;
    wifiName: string;
    wifiPassword: string;
    checkoutNotes: string;
    thankYouNote: string;
};

const empty: Info = {
    address: '',
    checkInTime: '',
    checkOutTime: '',
    arrivalInstructions: '',
    houseRules: '',
    wifiName: '',
    wifiPassword: '',
    checkoutNotes: '',
    thankYouNote: '',
};

const inputClass = 'w-full min-h-[48px] rounded-xl border border-field bg-white px-4 py-3 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-70';

interface GuestInfoManagerProps {
    listingId: string;
}

// The details guests get in their check-in email (#59). Private: never shown on the website.
const GuestInfoManager: React.FC<GuestInfoManagerProps> = ({ listingId }) => {
    const [info, setInfo] = useState<Info>(empty);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        let cancelled = false;
        axios
            .get(`/api/listings/${listingId}/guest-info`)
            .then(({ data }) => {
                if (cancelled) return;
                setInfo(Object.fromEntries(
                    Object.keys(empty).map((key) => [key, data?.[key] ?? ''])
                ) as Info);
            })
            .catch(() => toast.error('Could not load check-in details'))
            .finally(() => !cancelled && setIsLoading(false));
        return () => { cancelled = true; };
    }, [listingId]);

    const update = (field: keyof Info) =>
        (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
            setInfo((current) => ({ ...current, [field]: event.target.value }));

    const save = async () => {
        setIsSaving(true);
        try {
            await axios.put(`/api/listings/${listingId}/guest-info`, info);
            toast.success('Check-in details saved');
        } catch {
            toast.error('Could not save check-in details');
        } finally {
            setIsSaving(false);
        }
    };

    const disabled = isLoading || isSaving;

    return (
        <div className="space-y-4 rounded-2xl border border-line bg-white p-5 md:p-6">
            <div>
                <h2 className="mb-1 text-xl font-bold text-ink">Check-in details</h2>
                <p className="text-sm text-slate-600">
                    The address, times, directions and house rules go to guests with their payment receipt, and again
                    8 days before check-in. The Wi-Fi details go with the door code 30 minutes before check-in. Guests
                    also get a check-out reminder the evening before and a thank-you afterwards. The address is never
                    shown on the website.
                </p>
            </div>

            <label className="block text-sm">
                <span className="mb-1.5 block font-semibold text-ink">Address</span>
                <textarea rows={2} value={info.address} onChange={update('address')} disabled={disabled} className={inputClass} />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm">
                    <span className="mb-1.5 block font-semibold text-ink">Check-in from</span>
                    <input value={info.checkInTime} onChange={update('checkInTime')} placeholder="15:00" disabled={disabled} className={inputClass} />
                </label>
                <label className="block text-sm">
                    <span className="mb-1.5 block font-semibold text-ink">Check-out by</span>
                    <input value={info.checkOutTime} onChange={update('checkOutTime')} placeholder="10:00" disabled={disabled} className={inputClass} />
                </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm">
                    <span className="mb-1.5 block font-semibold text-ink">Wi-Fi network</span>
                    <input value={info.wifiName} onChange={update('wifiName')} disabled={disabled} className={inputClass} />
                </label>
                <label className="block text-sm">
                    <span className="mb-1.5 block font-semibold text-ink">Wi-Fi password</span>
                    <input value={info.wifiPassword} onChange={update('wifiPassword')} disabled={disabled} className={inputClass} />
                </label>
            </div>

            <label className="block text-sm">
                <span className="mb-1.5 block font-semibold text-ink">Directions and arrival notes</span>
                <textarea
                    rows={5}
                    value={info.arrivalInstructions}
                    onChange={update('arrivalInstructions')}
                    placeholder="Parking, where the lockbox is, how to get in, house notes"
                    disabled={disabled}
                    className={inputClass}
                />
            </label>

            <label className="block text-sm">
                <span className="mb-1.5 block font-semibold text-ink">House rules</span>
                <span className="mb-1.5 block text-slate-600">Shown on the listing page and in the check-in email. One rule per line.</span>
                <textarea
                    rows={6}
                    value={info.houseRules}
                    onChange={update('houseRules')}
                    placeholder={'No pets\nNo smoking, including vaping\nQuiet hours 23:00 to 07:00'}
                    disabled={disabled}
                    className={inputClass}
                />
            </label>

            <label className="block text-sm">
                <span className="mb-1.5 block font-semibold text-ink">Before you leave</span>
                <span className="mb-1.5 block text-slate-600">Emailed the evening before check-out, with the check-out time.</span>
                <textarea
                    rows={4}
                    value={info.checkoutNotes}
                    onChange={update('checkoutNotes')}
                    placeholder={'Please leave the house tidy, the fridge empty and the ovens cleaned.\nLate check-out may be possible at £20 an hour: just ask.'}
                    disabled={disabled}
                    className={inputClass}
                />
            </label>

            <label className="block text-sm">
                <span className="mb-1.5 block font-semibold text-ink">Thank-you note</span>
                <span className="mb-1.5 block text-slate-600">Added to the thank-you email after check-out (optional).</span>
                <textarea
                    rows={3}
                    value={info.thankYouNote}
                    onChange={update('thankYouNote')}
                    disabled={disabled}
                    className={inputClass}
                />
            </label>

            <Button small label={isSaving ? 'Saving...' : 'Save check-in details'} onClick={save} disabled={disabled} />
        </div>
    );
};

export default GuestInfoManager;
