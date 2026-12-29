'use client';

import { FieldErrors, FieldValues, RegisterOptions, UseFormRegister } from "react-hook-form";

interface InputProps {
    id: string;
    label: string;
    type?: string;
    disabled?: boolean;
    formatPrice?: boolean;
    required?: boolean;
    // Extra checks (pattern, minLength...) with messages that say how to fix the problem
    rules?: RegisterOptions;
    // Shown under the label before anything goes wrong, e.g. "At least 8 characters"
    hint?: string;
    // Message when a required field is empty; defaults to "Enter your <label>"
    requiredMessage?: string;
    autoComplete?: string;
    inputMode?: 'numeric';
    register: UseFormRegister<FieldValues>;
    errors: FieldErrors;
}

// Label above the field, hint under the label, and an error under the field
// that says what to fix (ui-patterns: labels-above-inputs, errors-explain-fix).
const Input: React.FC<InputProps> = ({
    id,
    label,
    type = "text",
    disabled,
    formatPrice,
    required,
    rules,
    hint,
    requiredMessage,
    autoComplete,
    inputMode,
    register,
    errors
}) => {
    const error = errors[id];
    const message = typeof error?.message === 'string' && error.message
        ? error.message
        : error ? (requiredMessage || `Enter your ${label.toLowerCase()}`) : null;
    const describedBy = [hint && `${id}-hint`, message && `${id}-error`].filter(Boolean).join(' ') || undefined;

    return (
        <div className="w-full">
            <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-ink">
                {label}
                {!required && <span className="font-normal text-slate-500"> (optional)</span>}
            </label>
            {hint && <p id={`${id}-hint`} className="mb-1.5 text-sm text-slate-600">{hint}</p>}
            <div className="relative">
                {formatPrice && (
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-semibold text-slate-600">£</span>
                )}
                <input
                    id={id}
                    disabled={disabled}
                    {...register(id, {
                        required: required ? (requiredMessage || `Enter your ${label.toLowerCase()}`) : false,
                        ...rules,
                    })}
                    type={type}
                    // Prices can have pence
                    step={formatPrice ? '0.01' : undefined}
                    inputMode={formatPrice ? 'decimal' : inputMode}
                    autoComplete={autoComplete}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={describedBy}
                    className={`
                        w-full
                        min-h-[48px]
                        rounded-xl
                        border
                        bg-white
                        px-4
                        py-3
                        text-base
                        text-ink
                        outline-none
                        transition
                        disabled:cursor-not-allowed
                        disabled:opacity-70
                        focus:ring-4
                        ${formatPrice ? 'pl-9' : ''}
                        focus-visible:outline-none
                        ${error ? 'border-rose-600 focus:border-rose-600 focus:ring-rose-500/30' : 'border-field focus:border-primary focus:ring-primary/20'}
                    `}
                />
            </div>
            {message && (
                <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm font-medium text-rose-700">
                    {message}
                </p>
            )}
        </div>
    )
}

export default Input;
