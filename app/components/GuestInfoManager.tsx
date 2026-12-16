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
    wifiName: string;
    wifiPassword: string;
};

const empty: Info = {
    address: '',
    checkInTime: '',
    checkOutTime: '',
    arrivalInstructions: '',
    wifiName: '',
    wifiPassword: '',
};

const inputClass = 'w-full p-2 border border-neutral-300 rounded-md outline-none focus:border-black disabled:opacity-70';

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
        <div className="space-y-4 p-4 border rounded-lg">
            <div>
                <h3 className="text-lg font-semibold mb-2">Guest check-in details</h3>
                <p className="text-sm text-gray-600">
                    Sent to guests with their door code on the morning of check-in, once they have paid.
                    Never shown on the website.
                </p>
            </div>

            <label className="block text-sm">
                <span className="block font-medium mb-1">Address</span>
                <textarea rows={2} value={info.address} onChange={update('address')} disabled={disabled} className={inputClass} />
            </label>

            <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm">
                    <span className="block font-medium mb-1">Check-in from</span>
                    <input value={info.checkInTime} onChange={update('checkInTime')} placeholder="15:00" disabled={disabled} className={inputClass} />
                </label>
                <label className="block text-sm">
                    <span className="block font-medium mb-1">Check-out by</span>
                    <input value={info.checkOutTime} onChange={update('checkOutTime')} placeholder="10:00" disabled={disabled} className={inputClass} />
                </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm">
                    <span className="block font-medium mb-1">Wi-Fi network</span>
                    <input value={info.wifiName} onChange={update('wifiName')} disabled={disabled} className={inputClass} />
                </label>
                <label className="block text-sm">
                    <span className="block font-medium mb-1">Wi-Fi password</span>
                    <input value={info.wifiPassword} onChange={update('wifiPassword')} disabled={disabled} className={inputClass} />
                </label>
            </div>

            <label className="block text-sm">
                <span className="block font-medium mb-1">Directions and arrival notes</span>
                <textarea
                    rows={5}
                    value={info.arrivalInstructions}
                    onChange={update('arrivalInstructions')}
                    placeholder="Parking, where the lockbox is, how to get in, house notes"
                    disabled={disabled}
                    className={inputClass}
                />
            </label>

            <Button small label={isSaving ? 'Saving...' : 'Save check-in details'} onClick={save} disabled={disabled} />
        </div>
    );
};

export default GuestInfoManager;
