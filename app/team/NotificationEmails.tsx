'use client';

import axios from 'axios';
import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';

import { collapseRow } from '../libs/collapseRow';
import { shake } from '../libs/shake';

const inputClass = 'w-full min-h-[48px] rounded-xl border border-field bg-white px-4 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-70';

const errorMessage = (error: unknown, fallback: string): string =>
    (axios.isAxiosError(error) && error.response?.data?.error) || fallback;

// Who gets new booking requests, other hosts' decisions, lockbox reminders and unpaid-booking notices
const NotificationEmails = () => {
    const [emails, setEmails] = useState<string[]>([]);
    const [newEmail, setNewEmail] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [problem, setProblem] = useState('');

    useEffect(() => {
        axios.get('/api/settings/notifications')
            .then(({ data }) => setEmails(data.emails))
            .catch((error) => toast.error(errorMessage(error, 'Could not load the notification emails')))
            .finally(() => setIsLoading(false));
    }, []);

    // `row` is the one being taken out, which closes up; `field` the one being added from
    const save = async (next: string[], done: string, { row, field }: { row?: HTMLElement | null; field?: HTMLElement | null }) => {
        setIsSaving(true);
        setProblem('');
        try {
            const { data } = await axios.put('/api/settings/notifications', { emails: next });
            toast.success(done);
            await collapseRow(row);
            setEmails(data.emails);
            return true;
        } catch (error) {
            const message = errorMessage(error, "Couldn't save. Try again.");
            if (field) {
                setProblem(message);
                shake(field);
            } else toast.error(message);
            return false;
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <section className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5" aria-labelledby="notify-heading">
            <div>
                <h2 id="notify-heading" className="text-lg font-bold text-ink">Booking request emails</h2>
                <p className="text-sm text-slate-600">New booking requests, other hosts&apos; decisions, lockbox reminders and unpaid-booking notices go to these addresses.</p>
            </div>
            {isLoading ? (
                <p className="text-sm text-slate-600">Loading…</p>
            ) : (
                <ul className="divide-y divide-line rounded-xl border border-line" aria-label="Booking request emails">
                    {emails.map((email) => (
                        <li key={email} className="flex items-center justify-between gap-3 px-4 py-2">
                            <span className="break-all text-ink">{email}</span>
                            <button
                                type="button"
                                disabled={isSaving || emails.length === 1}
                                title={emails.length === 1 ? 'Keep at least one address' : undefined}
                                onClick={(e) => save(emails.filter((x) => x !== email), 'Address removed', { row: e.currentTarget.closest('li') })}
                                className="min-h-[44px] rounded-lg px-3 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                            >
                                Remove
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            <form
                className="flex flex-col gap-2 sm:flex-row"
                onSubmit={async (event) => {
                    event.preventDefault();
                    const field = document.getElementById('notify-email');
                    if (newEmail.trim() && await save([...emails, newEmail.trim()], 'Address added', { field })) setNewEmail('');
                }}
            >
                <label htmlFor="notify-email" className="sr-only">Email address to add</label>
                <input id="notify-email" type="email" required value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="name@example.com" disabled={isSaving} aria-invalid={!!problem} aria-describedby={problem ? 'notify-email-error' : undefined} className={`${inputClass} ${problem ? '!border-rose-600' : ''}`} />
                <button type="submit" disabled={isSaving} className="press min-h-[48px] shrink-0 rounded-xl bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary-deep disabled:opacity-60">
                    Add
                </button>
            </form>
            {problem && <p id="notify-email-error" role="alert" className="-mt-2 text-sm font-medium text-rose-700">{problem}</p>}
        </section>
    );
};

export default NotificationEmails;
