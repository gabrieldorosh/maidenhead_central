'use client';

import Link from 'next/link';
import { PiShieldCheckBold } from 'react-icons/pi';

import { CANCELLATION_POLICY_LINES, CANCELLATION_POLICY_SHORT, DATE_CHANGE_SHORT } from '@/app/libs/cancellation';
import InfoDialogBox from './InfoDialogBox';

// Small box next to the house rules; the full policy opens in a dialog
const CancellationPolicyBox = () => (
    <InfoDialogBox id="cancellation" icon={PiShieldCheckBold} title="Cancellation policy" summary={CANCELLATION_POLICY_SHORT}>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-slate-700">
            {CANCELLATION_POLICY_LINES.map((line) => <li key={line}>{line}</li>)}
        </ul>
        <p className="mt-4 text-slate-700">{DATE_CHANGE_SHORT}</p>
        <p className="mt-4 text-sm text-slate-600">
            Days are counted to your check-in date. Full details are in our{' '}
            <Link href="/terms" className="font-semibold text-primary underline">booking terms</Link>.
        </p>
    </InfoDialogBox>
);

export default CancellationPolicyBox;
