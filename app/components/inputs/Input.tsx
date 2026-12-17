'use client';

import { FieldErrors, FieldValues, UseFormRegister } from "react-hook-form";
import { BiPound } from "react-icons/bi";

interface InputProps {
    id: string;
    label: string;
    type?: string;
    disabled?: boolean;
    formatPrice?: boolean;
    required?: boolean;
    register: UseFormRegister<FieldValues>;
    errors: FieldErrors;
}

const Input: React.FC<InputProps> = ({
    id,
    label,
    type = "text",
    disabled,
    formatPrice,
    required,
    register,
    errors
}) => {
    return (
        <div className="w-full relative">
            {formatPrice && (
                <BiPound 
                    size={24}
                    className="
                        text-neutral-700
                        absolute
                        top-5
                        left-2
                    "
                />
            )}
            <input 
                id = {id}
                disabled = {disabled}
                {...register(id, { required })}
                placeholder=" "
                type={type}
                aria-invalid={errors[id] ? true : undefined}
                className={`
                    peer
                    w-full
                    p-4
                    pt-6
                    font-medium
                    text-slate-800
                    bg-white/90
                    border
                    rounded-xl
                    outline-none
                    transition
                    disabled:opacity-70
                    disabled:cursor-not-allowed
                    ${formatPrice ? 'pl-9' : 'pl-4'}    
                    ${errors[id] ? 'border-rose-500' : 'border-[#d4c7b5]'}
                    ${errors[id] ? 'focus:border-rose-500' : 'focus:border-primary'}
                    focus:ring-2
                    ${errors[id] ? 'focus:ring-rose-100' : 'focus:ring-primary/15'}
                `}
            />
            <label
                htmlFor={id}
                className={`
                    absolute
                    text-md
                    duration-150
                    transform
                    -translate-y-3
                    top-5
                    z-10
                    origin-[0]
                    ${formatPrice ? 'left-9' : 'left-4'}
                    peer-placeholder-shown:scale-100
                    peer-placeholder-shown:translate-y-0
                    peer-focus:scale-75
                    peer-focus:-translate-y-4
                    ${errors[id] ? 'text-rose-500' : 'text-slate-500'}
                `}
            >
                {label}
                {required && <span className="text-rose-500">*</span>}
            </label>
        </div>
    )
}

export default Input;