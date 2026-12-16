'use client';

interface MenuItemProps {
    onClick: () => void;
    label: string;
}

const MenuItem: React.FC<MenuItemProps> = ({
    onClick,
    label,
}) => {
    return (
        <button
            type="button"
            onClick={onClick}
            className="
                block
                w-full
                text-left
                px-4
                py-3
                hover:bg-[#f2ecdf]
                transition-colors
                font-medium
                text-slate-700
            "
        >
            {label}
        </button>
    )
}

export default MenuItem;