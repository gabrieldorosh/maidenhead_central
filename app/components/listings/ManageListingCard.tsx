'use client';

import { formatPounds } from '@/app/libs/money';
import { useRouter } from "next/navigation";
import IconFacts, { homeFacts } from "../IconFacts";
import Link from "next/link";
import { SafeListing } from "@/app/types";
import { listingPath } from "@/app/libs/listingAddress";
import { useCallback } from "react";
import Image from "next/image";
import { LISTING_VISIBILITY_LABELS, visibilityOf } from "@/app/libs/listingVisibility";
import { describeSyncStatus, SyncTone } from "@/app/libs/calendarSyncStatus";

const SYNC_BADGE_CLASS: Record<SyncTone, string> = {
    off: 'bg-amber-50 text-amber-800',
    never: 'bg-slate-100 text-slate-700',
    ok: 'bg-band text-primary',
    stale: 'bg-amber-50 text-amber-800',
    error: 'bg-red-50 text-red-800',
};

interface ManageListingCardProps {
    data: SafeListing;
    onDelete?: (id: string) => void;
    disabled?: boolean;
}

const ManageListingCard: React.FC<ManageListingCardProps> = ({
    data,
    onDelete,
    disabled,
}) => {
    const router = useRouter();
    const handleManage = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        router.push(`/listings/${data.id}/manage`);
    }, [router, data.id]);

    const handleDelete = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        if (disabled) return;
        onDelete?.(data.id);
    }, [onDelete, data.id, disabled]);

    const visibility = visibilityOf(data);
    const sync = describeSyncStatus(data);
    const badge = "rounded-md px-2 py-0.5 text-xs font-semibold";

    return (
        <article className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:items-center">
            <Link href={listingPath(data)} className="relative block aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl bg-band sm:w-36" aria-label={`Open ${data.title}`}>
                <Image fill alt="" src={data.imageSrc} sizes="(max-width: 640px) 100vw, 144px" className="object-cover" />
            </Link>
            <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold text-ink">{data.title}</h2>
                <p className="text-slate-700">
                    <span className="font-semibold text-ink">{formatPounds(data.price)}</span> / night
                </p>
                <IconFacts facts={homeFacts(data)} className="mt-0.5 text-sm text-slate-700" />
                <div className="mt-2 flex flex-wrap gap-2">
                    {visibility === 'published' ? (
                        <span className={`${badge} bg-emerald-50 text-emerald-800`}>Published</span>
                    ) : (
                        <span className={`${badge} bg-slate-100 text-slate-700`}>
                            {LISTING_VISIBILITY_LABELS[visibility]}: not shown on the website
                        </span>
                    )}
                    <span className={`${badge} ${SYNC_BADGE_CLASS[sync.tone]}`}>{sync.label}</span>
                </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col sm:items-stretch">
                <button type="button" onClick={handleManage} className="press min-h-[44px] rounded-xl bg-primary px-4 text-sm font-bold text-white transition hover:bg-primary-deep">
                    Manage listing
                </button>
                <button type="button" onClick={handleDelete} disabled={disabled} className="min-h-[44px] rounded-xl border border-red-200 px-4 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60">
                    {disabled ? "Deleting…" : "Delete listing"}
                </button>
            </div>
        </article>
    );
};

export default ManageListingCard;
