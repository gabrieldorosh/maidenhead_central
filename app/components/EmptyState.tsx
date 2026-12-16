'use client';

import { useRouter } from "next/navigation";
import React from "react";
import Heading from "./Heading";
import Button from "./Button";

interface EmptyStateProps {
    title?: string;
    subtitle?: string;
    showReset?: boolean;
}

const EmptyState: React.FC<EmptyStateProps> = ({
    title="No Exact Matches Found",
    subtitle="Try searching for something else",
    showReset
}) => {
    const router = useRouter();
    return (
        <div
            className="
                h-[60vh]
                flex
                flex-col
                justify-center
                items-center
                px-4
            "
        >
            <div className="surface-card w-full max-w-xl p-8 text-center md:p-10">
                <p className="eyebrow mb-2">Maidenhead Central</p>
                <Heading
                    level={1}
                    title={title}
                    subtitle={subtitle}
                    center
                />
                <div className="mx-auto mt-6 w-52">
                    {showReset && (
                        <Button
                            outline
                            label="Remove Filters"
                            onClick={() => router.push("/")}
                        />
                    )}
                </div>
            </div>
        </div>
    )
}

export default EmptyState;