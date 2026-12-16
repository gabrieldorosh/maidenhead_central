'use client';

import { useRouter } from 'next/navigation';

import Heading from '../Heading';
import Search from '../navbar/Search';

interface SearchResultsHeaderProps {
    resultCount: number;
}

// Shown above filtered results on the home page, so guests can change or clear
// their search without the hero (which is hidden while filters are active).
const SearchResultsHeader: React.FC<SearchResultsHeaderProps> = ({
    resultCount,
}) => {
    const router = useRouter();

    return (
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <Heading
                level={1}
                title="Available homes"
                subtitle={`${resultCount} result${resultCount === 1 ? '' : 's'} for your current filters`}
            />
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Search />
                <button
                    type="button"
                    onClick={() => router.push('/')}
                    className="text-sm font-semibold text-primary underline-offset-4 hover:underline"
                >
                    Clear filters
                </button>
            </div>
        </div>
    );
}

export default SearchResultsHeader;
