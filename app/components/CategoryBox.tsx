'use client';

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";
import { IconType } from "react-icons";
import queryString, { ParsedQuery } from "query-string";

interface CategoryBoxProps {
    icon: IconType;
    label: string;
    selected?: boolean;
}

const CategoryBox: React.FC<CategoryBoxProps> = ({
    icon: Icon,
    label,
    selected = false,
}) => {
    const router = useRouter();
    const params = useSearchParams();

    const handleClick = useCallback(() => {
        let currentQuery: ParsedQuery<string> = {};

        // Check if we have existing query params and parse them
        if (params) {
            currentQuery = queryString.parse(params.toString());
        }

        // Add new category to query
        const updatedQuery: ParsedQuery<string> = {
            ...currentQuery,
            category: label
        }

        // Reset category if already selected
        if (params?.get('category') === label) {
            delete updatedQuery.category;
        }

        // Generate and push new URL
        const url = queryString.stringifyUrl(
            {
                url: '/',
                query: updatedQuery,
            }, 
            { skipNull: true }
        );

        router.push(url);
    }, [label, params, router]);

    return (
        <div
            onClick={handleClick}
            className={`
                flex
                flex-col
                items-center
                justify-center
                gap-2
                px-4
                py-3
                rounded-2xl
                border
                transition-all
                cursor-pointer
                min-w-[126px]
                ${selected ? 'border-[#c7b99e] bg-[#f8f2e6] text-slate-800 shadow-[0_12px_26px_-20px_rgba(17,36,46,0.7)]' : 'border-transparent bg-white/60 text-slate-500 hover:border-[#d9ccba] hover:bg-white/85 hover:text-slate-700'}
            `}
        >
            <Icon size={24} />
            <div className="font-medium text-sm text-center whitespace-nowrap">
                {label}
            </div>
        </div>
    )
}

export default CategoryBox;