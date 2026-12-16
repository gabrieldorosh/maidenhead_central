'use client';

import { useCallback, useState } from "react";
import { AiOutlineMinus, AiOutlinePlus } from "react-icons/ai";

interface CounterProps {
    title: string;
    subtitle: string;
    value: number;
    onChange: (value: number) => void;
    max?: number;
}

const Counter: React.FC<CounterProps> = ({
    title,
    subtitle,
    value,
    onChange,
    max = 99
}) => {
    const [inputValue, setInputValue] = useState(value.toString());

    const onAdd = useCallback(() => {
        if (value >= max) return;
        onChange(value + 1);
        setInputValue((value + 1).toString());
    }, [onChange, value, max]);

    const onSubtract = useCallback(() => {
        if (value === 1) return;
        onChange(value - 1);
        setInputValue((value - 1).toString());
    }, [onChange, value]);

    const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const inputVal = e.target.value;
        setInputValue(inputVal);
        
        const numValue = parseInt(inputVal);
        if (!isNaN(numValue) && numValue >= 1 && numValue <= max) {
            onChange(numValue);
        }
    }, [onChange, max]);

    const handleInputBlur = useCallback(() => {
        const numValue = parseInt(inputValue);
        if (isNaN(numValue) || numValue < 1) {
            setInputValue("1");
            onChange(1);
        } else if (numValue > max) {
            setInputValue(max.toString());
            onChange(max);
        } else {
            setInputValue(numValue.toString());
            onChange(numValue);
        }
    }, [inputValue, onChange, max]);

    const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            handleInputBlur();
            e.currentTarget.blur();
        }
    }, [handleInputBlur]);
    return (
        <div
            className="surface-soft flex flex-row items-center justify-between px-4 py-3"
        >
            <div className="flex flex-col">
                <div className="font-semibold text-slate-800">
                    {title}
                </div>
                <div className="text-sm text-slate-600">
                    {subtitle}
                </div>
            </div>
            <div className="flex flex-row items-center gap-4">
                <button
                    type="button"
                    onClick={onSubtract}
                    aria-label={`Fewer ${title.toLowerCase()}`}
                    disabled={value === 1}
                    className={`
                        w-10
                        h-10
                        rounded-full
                        border
                        border-[#cabfab]
                        flex
                        items-center
                        justify-center
                        text-slate-600
                        transition
                        select-none
                        ${value === 1 ? '' : 'cursor-pointer hover:bg-[#f6eee0]'}
                    `}
                    style={{ opacity: value === 1 ? 0.5 : 1 }}
                >
                    <AiOutlineMinus />
                </button>
                <input
                    type="text"
                    value={inputValue}
                    onChange={handleInputChange}
                    onBlur={handleInputBlur}
                    onKeyDown={handleKeyDown}
                    aria-label={title}
                    className="
                        w-6
                        text-center
                        text-xl
                        font-medium
                        text-slate-700
                        border-none
                        outline-none
                        bg-transparent
                    "
                    maxLength={2}
                />
                <button
                    type="button"
                    onClick={onAdd}
                    aria-label={`More ${title.toLowerCase()}`}
                    disabled={value >= max}
                    className={`
                        w-10
                        h-10
                        rounded-full
                        border
                        border-[#cabfab]
                        flex
                        items-center
                        justify-center
                        text-slate-600
                        transition
                        select-none
                        ${value >= max ? '' : 'cursor-pointer hover:bg-[#f6eee0]'}
                    `}
                    style={{ opacity: value >= max ? 0.5 : 1 }}
                >
                    <AiOutlinePlus />
                </button>
            </div>
        </div>
    );
}

export default Counter;