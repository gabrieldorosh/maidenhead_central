'use client';

import Link from "next/link";
import { useRouter } from "next/navigation";
import React from "react";

import Heading from "./Heading";
import { useLogInModal } from "@/app/hooks/modals";

interface EmptyStateProps {
    title?: string;
    subtitle?: string;
    // Search with no results: offer to clear the filters
    showReset?: boolean;
    // Signed out: offer to log in
    showLogin?: boolean;
    // Main action; defaults to "Return home"
    actionLabel?: string;
    actionHref?: string;
    // Inside the account area the page already has a frame, so drop the full-height centring
    compact?: boolean;
}

const primary = "press inline-flex min-h-[48px] items-center justify-center rounded-xl bg-primary px-6 font-bold text-white transition hover:bg-primary-deep";
const secondary = "press inline-flex min-h-[48px] items-center justify-center rounded-xl border border-line bg-white px-6 font-semibold text-ink transition hover:bg-band";

// Explains why there's nothing here and what to do next (ui-patterns: empty-states-teach)
const EmptyState: React.FC<EmptyStateProps> = ({
    title = "No homes match your search",
    subtitle = "Try different dates or fewer guests, or clear your filters to see every home.",
    showReset,
    showLogin,
    actionLabel = "Return home",
    actionHref = "/",
    compact,
}) => {
    const router = useRouter();
    const logInModal = useLogInModal();

    return (
        <div className={`flex flex-col items-center justify-center px-4 ${compact ? 'py-14' : 'min-h-[60vh] py-16'}`}>
            <div className="w-full max-w-lg text-center">
                <svg viewBox="0 0 24 24" aria-hidden="true" className="mx-auto mb-5 h-8 w-8 text-primary">
                    <path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" fill="currentColor" />
                </svg>
                <Heading level={1} title={title} subtitle={subtitle} center />
                <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                    {showLogin && (
                        <button type="button" onClick={logInModal.onOpen} className={primary}>
                            Log in
                        </button>
                    )}
                    {showReset ? (
                        <button type="button" onClick={() => router.push("/")} className={showLogin ? secondary : primary}>
                            Clear filters
                        </button>
                    ) : (
                        <Link href={actionHref} className={showLogin ? secondary : primary}>
                            {actionLabel}
                        </Link>
                    )}
                </div>
            </div>
        </div>
    )
}

export default EmptyState;
