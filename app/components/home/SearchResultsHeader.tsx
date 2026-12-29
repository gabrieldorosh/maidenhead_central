'use client';

import { useRouter } from 'next/navigation';

import Heading from '../Heading';
import Search from '../navbar/Search';

interface SearchResultsHeaderProps {
    resultCount: number;
    needLongerCount?: number; // homes shown greyed out: the search is shorter than their minimum stay
    shortestStay?: number | null;
}

export function subtitleFor(resultCount: number, needLongerCount: number, shortestStay: number | null): string {
    const matches = `${resultCount} ${resultCount === 1 ? 'home matches' : 'homes match'} your search`;
    if (!needLongerCount) {
        return matches;
    }
    if (!resultCount) {
        return `No homes for that many nights. Stays start at ${shortestStay} nights.`;
    }
    return `${matches}. ${needLongerCount} more ${needLongerCount === 1 ? 'home needs' : 'homes need'} a longer stay.`;
}

// Shown above filtered results on the home page, so guests can change or clear
// their search without the hero (which is hidden while filters are active).
const SearchResultsHeader: React.FC<SearchResultsHeaderProps> = ({
    resultCount,
    needLongerCount = 0,
    shortestStay = null,
}) => {
    const router = useRouter();

    return (
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <Heading
                level={1}
                title="Homes for your dates"
                subtitle={subtitleFor(resultCount, needLongerCount, shortestStay)}
            />
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Search />
                <button
                    type="button"
                    onClick={() => router.push('/')}
                    className="-my-3 min-h-[44px] text-sm font-semibold text-primary underline-offset-4 sm:my-0 hover:underline"
                >
                    Clear filters
                </button>
            </div>
        </div>
    );
}

export default SearchResultsHeader;
