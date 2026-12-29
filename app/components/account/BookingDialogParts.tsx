import { toast } from 'react-hot-toast';

import type { SafeBookingRequest } from '@/app/actions/getBookingRequests';
import { formatPounds } from '@/app/libs/money';
import { ukDateKey } from '@/app/libs/ukTime';

// Shared by the two booking popups: accept, decline or cancel (DecisionModal)
// and ChangeDatesModal

export const fieldClass = 'min-h-[44px] rounded-xl border border-field px-3 text-base outline-none focus:border-primary focus:ring-4 focus:ring-primary/15';

export const Warning: React.FC<{ children: React.ReactNode; role?: 'alert'; testId?: string }> = ({ children, role, testId }) => (
    <p role={role} data-testid={testId} className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{children}</p>
);

interface FieldProps {
    value: string;
    onChange: (value: string) => void;
    disabled: boolean;
}

// Any day from when they booked to today
export const AskedOn: React.FC<FieldProps & { request: SafeBookingRequest; today: string }> = ({ value, onChange, disabled, request, today }) => (
    <label className="flex items-center justify-between gap-3 text-sm text-slate-700">
        Day they asked
        <input type="date" value={value} min={ukDateKey(new Date(request.createdAt))} max={today}
            onChange={(event) => onChange(event.target.value)} disabled={disabled} className={fieldClass} />
    </label>
);

export const GuestMessage: React.FC<FieldProps> = ({ value, onChange, disabled }) => (
    <label className="block text-sm font-semibold text-ink">
        <span className="mb-1.5 block">Message to the guest <span className="font-normal text-slate-500">(optional)</span></span>
        <textarea value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled} rows={3} maxLength={2000}
            className="w-full resize-none rounded-xl border border-field p-3 text-base font-normal outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-70" />
    </label>
);

// Hosts are emailed about this too
export const sayDoorCodeMayStillSend = () =>
    toast.error('The door code email for today could not be stopped. Change the lockbox code.', { duration: 10000 });

// What changed, anything to pay back, and whether the guest was told
export function sayDone(done: string, request: SafeBookingRequest, { refund, emailSent }: { refund?: number | null; emailSent: boolean }) {
    if (refund) toast.success(`${done}. Pay back ${formatPounds(refund)}${request.refundInSumUp ? ' in SumUp' : ''}.`, { duration: 10000 });
    else toast.success(done);
    if (!emailSent) toast.error('The guest email could not be sent. Please contact the guest directly.');
}
