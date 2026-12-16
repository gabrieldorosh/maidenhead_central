'use client';

import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';

import Container from '../components/Container';
import Heading from '../components/Heading';
import { Role, ROLE_LABELS } from '../libs/roles';

type Member = { id: string; name: string | null; email: string | null; role: Role | null; cleanerListingIds: string[] };
type Listing = { id: string; title: string };

const inputClass = 'w-full p-2 border border-neutral-300 rounded-md outline-none focus:border-black disabled:opacity-70';
const buttonClass = 'px-4 py-2 rounded-lg text-sm font-semibold transition disabled:opacity-60 disabled:cursor-not-allowed';

const errorMessage = (error: unknown, fallback: string): string =>
    (axios.isAxiosError(error) && error.response?.data?.error) || fallback;

const TeamClient = () => {
    const [members, setMembers] = useState<Member[]>([]);
    const [listings, setListings] = useState<Listing[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    const [email, setEmail] = useState('');
    const [role, setRole] = useState<Role>('cleaner');
    const [listingIds, setListingIds] = useState<string[]>([]);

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

    const save = async (body: { email: string; role: Role | null; listingIds?: string[] }, done: string) => {
        setIsSaving(true);
        try {
            await axios.put('/api/team', body);
            toast.success(done);
            await load();
            return true;
        } catch (error) {
            toast.error(errorMessage(error, 'Could not save'));
            return false;
        } finally {
            setIsSaving(false);
        }
    };

    const onAdd = async (event: React.FormEvent) => {
        event.preventDefault();
        const ok = await save({ email, role, listingIds: role === 'cleaner' ? listingIds : [] }, 'Team updated');
        if (ok) {
            setEmail('');
            setListingIds([]);
        }
    };

    const edit = (member: Member) => {
        setEmail(member.email ?? '');
        setRole(member.role ?? 'cleaner');
        setListingIds(member.cleanerListingIds);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const remove = (member: Member) => {
        if (!member.email) return;
        if (!window.confirm(`Remove ${member.name || member.email} from the team? Their account stays, without any role.`)) return;
        save({ email: member.email, role: null }, 'Removed from the team');
    };

    const toggleListing = (id: string) =>
        setListingIds((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));

    const titleOf = (id: string) => listings.find((l) => l.id === id)?.title ?? 'Unknown property';

    return (
        <Container>
            <section className="mt-4 surface-card p-6 md:mt-6 md:p-8">
                <Heading level={1} title="Team" subtitle="Admins manage everything. Cleaners see the cleaning schedule for their properties." />

                <form onSubmit={onAdd} className="mt-6 p-4 border rounded-xl flex flex-col gap-4 max-w-xl">
                    <h3 className="font-semibold">Add or update someone</h3>
                    <p className="text-sm text-neutral-500">They need to sign up on the website first, using this email.</p>
                    <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Email address"
                        required
                        disabled={isSaving}
                        className={inputClass}
                    />
                    <div className="flex gap-4 text-sm">
                        {(['cleaner', 'admin'] as Role[]).map((r) => (
                            <label key={r} className="flex items-center gap-2">
                                <input type="radio" name="role" checked={role === r} onChange={() => setRole(r)} disabled={isSaving} />
                                {ROLE_LABELS[r]}
                            </label>
                        ))}
                    </div>
                    {role === 'cleaner' && (
                        <fieldset className="text-sm">
                            <legend className="font-medium mb-2">Properties they clean</legend>
                            {listings.length === 0 && <p className="text-neutral-500">No properties yet.</p>}
                            <div className="flex flex-col gap-1">
                                {listings.map((l) => (
                                    <label key={l.id} className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            checked={listingIds.includes(l.id)}
                                            onChange={() => toggleListing(l.id)}
                                            disabled={isSaving}
                                        />
                                        {l.title}
                                    </label>
                                ))}
                            </div>
                        </fieldset>
                    )}
                    <button type="submit" disabled={isSaving || !email.trim()} className={`${buttonClass} bg-neutral-900 text-white self-start`}>
                        {isSaving ? 'Saving...' : 'Save'}
                    </button>
                </form>

                <div className="mt-8 mb-16 flex flex-col gap-3 max-w-3xl">
                    {isLoading && <p className="text-neutral-500">Loading...</p>}
                    {!isLoading && members.length === 0 && (
                        <p className="text-neutral-500">
                            Nobody has a role yet. Admins set with the ADMIN_EMAILS setting don&apos;t appear here.
                        </p>
                    )}
                    {members.map((member) => (
                        <div key={member.id} className="border border-neutral-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                            <div className="flex-1 min-w-0">
                                <div className="font-medium">
                                    {member.name || member.email}{' '}
                                    <span className="text-xs px-2 py-0.5 rounded-full border border-neutral-200 text-neutral-600">
                                        {member.role ? ROLE_LABELS[member.role] : 'No role'}
                                    </span>
                                </div>
                                <div className="text-sm text-neutral-500 truncate">{member.email}</div>
                                {member.role === 'cleaner' && (
                                    <div className="text-sm text-neutral-600 mt-1">
                                        {member.cleanerListingIds.length
                                            ? member.cleanerListingIds.map(titleOf).join(', ')
                                            : 'No properties assigned'}
                                    </div>
                                )}
                            </div>
                            <div className="flex gap-2">
                                <button onClick={() => edit(member)} disabled={isSaving} className={`${buttonClass} border border-neutral-300`}>Edit</button>
                                <button onClick={() => remove(member)} disabled={isSaving} className={`${buttonClass} border border-red-300 text-red-700`}>Remove</button>
                            </div>
                        </div>
                    ))}
                </div>
            </section>
        </Container>
    );
};

export default TeamClient;
