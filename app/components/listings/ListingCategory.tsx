'use client';

import { IconType } from "react-icons";

interface ListingCategoryProps {
    icon: IconType,
    label: string,
    description: string,
}

const ListingCategory: React.FC<ListingCategoryProps> = ({
    icon: Icon,
    label,
    description,
}) => {
    return (
        <div className="flex flex-col gap-3">
            <div className="flex flex-row items-center gap-4">
                <Icon size={34} className="text-primary"/>
                <div className="flex flex-col">
                    <div className="section-title text-2xl font-semibold leading-tight">
                        {label}
                    </div>
                 <div className="text-sm text-slate-600">
                    {description}
                 </div>
                </div>
            </div>
        </div>
    )
}

export default ListingCategory;