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
    mark?: React.ReactNode; // in place of an icon, for one that changes
}

const Button: React.FC<ButtonProps> = ({
    onClick,
    label,
    disabled,
    outline,
    danger,
    small,
    icon: Icon,
    mark,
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
                press
                transition-all
                duration-200
                w-full
                border
                ${danger
                    ? (outline ? 'bg-white text-red-700 border-red-300 hover:bg-red-50' : 'bg-red-700 text-white border-red-700 hover:bg-red-800')
                    : (outline ? 'bg-white text-ink border-line hover:bg-band hover:border-primary/40' : 'bg-primary text-white border-primary hover:bg-primary-deep')}
                ${small ? 'min-h-[40px] py-2 text-sm font-semibold' : 'min-h-[48px] py-3 text-[0.95rem] font-bold'}
            `}
        >
            {Icon && (
                <Icon 
                    size={small ? 16 : 18}
                    className="shrink-0"
                />
            )}
            {mark}
            {label}
        </button>
    )
}

export default Button