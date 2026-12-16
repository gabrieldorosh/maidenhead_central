'use client';

import { IconType } from "react-icons";

interface ButtonProps {
    onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
    type?: 'button' | 'submit' | 'reset';
    label: string;
    disabled?: boolean;
    outline?: boolean;
    danger?: boolean;
    small?: boolean;
    icon?: IconType;
}

const Button: React.FC<ButtonProps> = ({
    onClick,
    label,
    disabled,
    outline,
    danger,
    small,
    icon: Icon,
    type = 'button',
}) => {
    return (
        <button
            type={type}
            onClick={onClick}
            disabled={disabled}
            className={`
                inline-flex
                items-center
                justify-center
                gap-2
                disabled:opacity-70
                disabled:cursor-not-allowed
                rounded-xl
                transition-all
                duration-200
                w-full
                border
                ${danger
                    ? (outline ? 'bg-white/85 text-red-700 border-red-300 hover:bg-red-50' : 'bg-red-700 text-white border-red-700 hover:bg-red-800')
                    : (outline ? 'bg-white/85 text-slate-700 border-[#cfc2af] hover:bg-[#f3ede2] hover:border-primary/60 hover:text-slate-900' : 'bg-primary text-white border-primary hover:bg-[#174750]')}
                ${small ? 'py-2 text-sm font-semibold' : 'py-3 text-[0.95rem] font-semibold'}
                shadow-[0_8px_24px_-16px_rgba(24,44,54,0.6)]
            `}
        >
            {Icon && (
                <Icon 
                    size={small ? 16 : 18}
                    className="shrink-0"
                />
            )}
            {label}
        </button>
    )
}

export default Button