'use client';

import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';

import Container from '../components/Container';
import PageHeader from '../components/account/PageHeader';
import NotificationEmails from './NotificationEmails';
import WhatsAppNumbers from './WhatsAppNumbers';
import { useConfirm } from '../hooks/useConfirm';
import { collapseRow } from '../libs/collapseRow';
import { formatPounds } from '../libs/money';
import { Role, ROLE_LABELS } from '../libs/roles';
import { shake } from '../libs/shake';
import { statusChip } from '../libs/statusChip';

type Member = { id: string; name: string | null; email: string | null; role: Role | null; cleanerListingIds: string[]; cleanerPay: number | null };
type Listing = { id: string; title: string };

const inputClass = 'w-full min-h-[48px] rounded-xl border border-field bg-white px-4 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-70';
const buttonClass = 'press min-h-[44px] px-4 rounded-xl text-sm font-semibold transition disabled:opacity-60 disabled:cursor-not-allowed';

const errorMessage = (error: unknown, fallback: string): string =>
    (axios.isAxiosError(error) && error.response?.data?.error) || fallback;

const TeamClient = () => {
    const [members, setMembers] = useState<Member[]>([]);
    const [listings, setListings] = useState<Listing[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [problem, setProblem] = useState('');
    const { ask, popup } = useConfirm();

    const [email, setEmail] = useState('');
    const [role, setRole] = useState<Role>('cleaner');
    const [listingIds, setListingIds] = useState<string[]>([]);
    const [pay, setPay] = useState('');
    const [payProblem, setPayProblem] = useState('');

    const load = useCallback(async () => {
        try {
            const { data } = await axios.get('/api/team');
            setMembers(data.members);
            setListings(data.listings);
        } catch (error) {
            toast.error(errorMessage(error, 'Could not load the team'));
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    const save = async (body: { email: string; role: Role | null; listingIds?: string[]; pay?: string }, done: string, row?: HTMLElement | null) => {
        setIsSaving(true);
        setProblem('');
        setPayProblem('');
        try {
            await axios.put('/api/team', body);
            toast.success(done);
            await collapseRow(row);
            await load();
            return true;
        } catch (error) {
            const message = errorMessage(error, 'Could not save');
            // Adding someone: say what's wrong under the box it's about
            if (axios.isAxiosError(error) && error.response?.data?.field === 'pay') {
                setPayProblem(message);
                shake(document.getElementById('team-pay'));
            } else if (body.role) {
                setProblem(message);
                shake(document.getElementById('team-email'));
            } else toast.error(message);
            return false;
        } finally {
            setIsSaving(false);
        }
    };

    const onAdd = async (event: React.FormEvent) => {
        event.preventDefault();
        const ok = await save({ email, role, ...(role === 'cleaner' ? { listingIds, pay } : { listingIds: [] }) }, 'Team updated');
        if (ok) {
            setEmail('');
            setListingIds([]);
            setPay('');
        }
    };

    const edit = (member: Member) => {
        setProblem('');
        setPayProblem('');
        setEmail(member.email ?? '');
        setRole(member.role ?? 'cleaner');
        setListingIds(member.cleanerListingIds);
        setPay(member.cleanerPay === null ? '' : formatPounds(member.cleanerPay).slice(1));
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const remove = async (member: Member, row: HTMLElement | null) => {
        if (!member.email) return;
        if (!await ask({
            title: `Remove ${member.name || member.email}?`,
            body: 'They can no longer see the hosting pages or the cleaning schedule. Their account stays, without any role.',
            action: 'Remove',
            keep: 'Keep them',
        })) return;
        save({ email: member.email, role: null }, 'Removed from the team', row);
    };

    const toggleListing = (id: string) =>
        setListingIds((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));

    const titleOf = (id: string) => listings.find((l) => l.id === id)?.title ?? 'Unknown property';

    return (
        <Container>
            <PageHeader title="Team" subtitle="Admins manage everything. Cleaners see the cleaning schedule for the homes they look after." />
            <div className="mb-8 grid gap-6 lg:grid-cols-2 lg:items-start">
                <NotificationEmails />
                <WhatsAppNumbers />
            </div>
            <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start">
                <form onSubmit={onAdd} className="order-first flex flex-col gap-4 rounded-2xl border border-line bg-band p-5 xl:order-last">
                    <h2 className="text-lg font-bold text-ink">Add or change someone</h2>
                    <p className="text-sm text-slate-600">They need to sign up on the website first, with this email.</p>
                    <label htmlFor="team-email" className="-mb-2 text-sm font-semibold text-ink">Email address</label>
                    <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        id="team-email"
                        autoComplete="off"
                        required
                        disabled={isSaving}
                        aria-invalid={!!problem}
                        aria-describedby={problem ? 'team-email-error' : undefined}
                        className={`${inputClass} ${problem ? '!border-rose-600' : ''}`}
                    />
                    {problem && <p id="team-email-error" role="alert" className="-mt-2 text-sm font-medium text-rose-700">{problem}</p>}
                    <fieldset className="flex flex-wrap gap-2 text-sm"><legend className="mb-2 text-sm font-semibold text-ink">Role</legend>
                        {(['cleaner', 'admin'] as Role[]).map((r) => (
                            <label key={r} className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-line bg-white px-4 font-semibold has-[:checked]:border-primary has-[:checked]:text-primary">
                                <input type="radio" name="role" checked={role === r} onChange={() => setRole(r)} disabled={isSaving} className="accent-[#0047ab]" />
                                {ROLE_LABELS[r]}
                            </label>
                        ))}
                    </fieldset>
                    {role === 'cleaner' && (
                        <fieldset className="text-sm">
                            <legend className="mb-2 font-semibold text-ink">Homes they clean</legend>
                            {listings.length === 0 && <p className="text-slate-600">No properties yet.</p>}
                            <div className="flex flex-col gap-1">
                                {listings.map((l) => (
                                    <label key={l.id} className="flex min-h-[40px] items-center gap-2">
                                        <input
                                            type="checkbox"
                                            checked={listingIds.includes(l.id)}
                                            onChange={() => toggleListing(l.id)}
                                            disabled={isSaving}
                                            className="h-4 w-4 accent-[#0047ab]"
                                        />
                                        {l.title}
                                    </label>
                                ))}
                            </div>
                        </fieldset>
                    )}
                    {role === 'cleaner' && (
                        <div>
                            <label htmlFor="team-pay" className="mb-2 block text-sm font-semibold text-ink">Usual pay for a clean (£)</label>
                            <input
                                id="team-pay"
                                inputMode="decimal"
                                autoComplete="off"
                                value={pay}
                                onChange={(e) => setPay(e.target.value)}
                                disabled={isSaving}
                                aria-invalid={!!payProblem}
                                aria-describedby={payProblem ? 'team-pay-error' : 'team-pay-hint'}
                                className={`${inputClass} ${payProblem ? '!border-rose-600' : ''}`}
                            />
                            {payProblem
                                ? <p id="team-pay-error" role="alert" className="mt-2 text-sm font-medium text-rose-700">{payProblem}</p>
                                : <p id="team-pay-hint" className="mt-2 text-sm text-slate-600">You can change it for any clean on the Cleaning page. Only hosts see it.</p>}
                        </div>
                    )}
                    <button type="submit" disabled={isSaving || !email.trim()} className={`${buttonClass} bg-primary text-white hover:bg-primary-deep`}>
                        {isSaving ? 'Saving…' : 'Save team member'}
                    </button>
                </form>

                <div className="flex flex-col gap-3">
                    {isLoading && <p className="text-slate-600">Loading...</p>}
                    {!isLoading && members.length === 0 && (
                        <p className="text-slate-600">
                            Nobody has a role yet. Admins set with the ADMIN_EMAILS setting don&apos;t appear here.
                        </p>
                    )}
                    {members.map((member) => (
                        <div key={member.id} data-member className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:items-center">
                            <div className="flex-1 min-w-0">
                                <div className="font-bold text-ink">
                                    {member.name || member.email}{' '}
                                    <span className={`${statusChip} ml-1 ${member.role ? 'text-primary' : 'text-slate-500'}`}>
                                        {member.role ? ROLE_LABELS[member.role] : 'No role'}
                                    </span>
                                </div>
                                <div className="text-sm text-slate-600 truncate">{member.email}</div>
                                {member.role === 'cleaner' && (
                                    <div className="text-sm text-slate-600 mt-1">
                                        {member.cleanerListingIds.length
                                            ? member.cleanerListingIds.map(titleOf).join(', ')
                                            : 'No properties assigned'}
                                        {member.cleanerPay !== null && ` · ${formatPounds(member.cleanerPay)} a clean`}
                                    </div>
                                )}
                            </div>
                            <div className="flex gap-2">
                                <button onClick={() => edit(member)} disabled={isSaving} className={`${buttonClass} border border-line hover:bg-band`}>Edit</button>
                                <button onClick={(e) => remove(member, e.currentTarget.closest('[data-member]'))} disabled={isSaving} className={`${buttonClass} border border-red-200 text-red-700 hover:bg-red-50`}>Remove</button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
            {popup}
        </Container>
    );
};

export default TeamClient;
