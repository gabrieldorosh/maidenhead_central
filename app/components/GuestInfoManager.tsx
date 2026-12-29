'use client';

import axios from 'axios';
import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';

import Button from './Button';
import { HouseCharge, MAX_CHARGES } from '@/app/libs/houseRules';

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

type Rules = { petsAllowed: boolean | null; charges: HouseCharge[] };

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
    const [rules, setRules] = useState<Rules>({ petsAllowed: null, charges: [] });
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
                setRules({ petsAllowed: data?.petsAllowed ?? null, charges: data?.charges ?? [] });
            })
            .catch(() => toast.error('Could not load check-in details'))
            .finally(() => !cancelled && setIsLoading(false));
        return () => { cancelled = true; };
    }, [listingId]);

    const update = (field: keyof Info) =>
        (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
            setInfo((current) => ({ ...current, [field]: event.target.value }));

    const setCharge = (index: number, change: Partial<HouseCharge>) =>
        setRules((current) => ({ ...current, charges: current.charges.map((charge, i) => (i === index ? { ...charge, ...change } : charge)) }));

    const save = async () => {
        setIsSaving(true);
        try {
            const { data } = await axios.put(`/api/listings/${listingId}/guest-info`, { ...info, ...rules });
            setRules({ petsAllowed: data.petsAllowed ?? null, charges: data.charges ?? [] });
            toast.success('Check-in details saved');
        } catch (error) {
            const message = axios.isAxiosError(error) ? error.response?.data?.error : null;
            toast.error(message || 'Could not save check-in details');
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
                <span className="mb-1.5 block text-slate-600">Shown on the listing page and in the check-in email. One rule per line. Start a line with ## to make it a heading, and put anything that costs money under Charges.</span>
                <textarea
                    rows={10}
                    value={info.houseRules}
                    onChange={update('houseRules')}
                    placeholder={'## Smoking\nNo smoking, including vaping\n## Noise\nQuiet hours 23:00 to 07:00'}
                    disabled={disabled}
                    className={inputClass}
                />
            </label>

            <label className="block text-sm">
                <span className="mb-1.5 block font-semibold text-ink">Pets</span>
                <select
                    value={rules.petsAllowed === null ? '' : rules.petsAllowed ? 'yes' : 'no'}
                    onChange={(e) => setRules((current) => ({ ...current, petsAllowed: e.target.value ? e.target.value === 'yes' : null }))}
                    disabled={disabled}
                    className={inputClass}
                >
                    <option value="">Not mentioned</option>
                    <option value="no">No pets</option>
                    <option value="yes">Pets are welcome</option>
                </select>
            </label>

            <fieldset disabled={disabled} className="text-sm">
                <legend className="font-semibold text-ink">Charges</legend>
                <p className="mb-3 mt-1.5 text-slate-600">Shown as a table under the house rules, and in the same emails.</p>
                {rules.charges.length > 0 && (
                    <ul className="mb-3 flex flex-col gap-3" aria-label="Charges">
                        {rules.charges.map((charge, index) => (
                            <li key={index} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[2fr_1fr_auto]">
                                <input aria-label="What for" placeholder="e.g. Early check-in" maxLength={100} value={charge.item}
                                    onChange={(e) => setCharge(index, { item: e.target.value })} className={`${inputClass} col-span-2 sm:col-span-1`} />
                                <input aria-label="Cost" placeholder="e.g. £20 an hour" maxLength={60} value={charge.cost}
                                    onChange={(e) => setCharge(index, { cost: e.target.value })} className={inputClass} />
                                <button
                                    type="button"
                                    onClick={() => setRules((current) => ({ ...current, charges: current.charges.filter((_, i) => i !== index) }))}
                                    aria-label={`Remove ${charge.item || 'this charge'}`}
                                    className="min-h-[44px] rounded-lg px-3 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                                >
                                    Remove
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
                <div className="sm:max-w-[12rem]">
                    <Button small outline label="Add a charge" disabled={disabled || rules.charges.length >= MAX_CHARGES}
                        onClick={() => setRules((current) => ({ ...current, charges: [...current.charges, { item: '', cost: '' }] }))} />
                </div>
            </fieldset>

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
