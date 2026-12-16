'use client';

import { IconType } from "react-icons";

interface CategoryInputProps {
    icon: IconType;
    label: string;
    selected?: boolean;
    onClick: (value: string) => void;
}

const CategoryInput: React.FC<CategoryInputProps> = ({
    icon: Icon,
    label,
    selected,
    onClick,
}) => {
    return (
        <div
            onClick={() => onClick(label)}
            className={`
                rounded-2xl
                border
                p-4
                flex
                flex-col
                gap-3
                bg-white/85
                hover:border-primary
                transition-colors
                cursor-pointer
                ${selected ? 'border-primary shadow-[0_12px_24px_-18px_rgba(17,36,46,0.75)]' : 'border-[#d8ccba]'}
            `}
        >
            <Icon size={28} className="text-primary" />
            <div className="font-semibold text-slate-700">
                {label}
            </div>
        </div>
    )
}

export default CategoryInput;