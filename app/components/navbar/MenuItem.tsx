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
        <div
            onClick={onClick}
            className="
                px-4
                py-3
                hover:bg-[#f2ecdf]
                transition-colors
                font-medium
                text-slate-700
            "
        >
            {label}
        </div>
    )
}

export default MenuItem;