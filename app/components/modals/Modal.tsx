'use client';

import { useCallback, useEffect, useRef, useState } from "react";
import { IoMdClose } from "react-icons/io";
import Button from "../Button";
import { useFocusTrap } from "@/app/hooks/useFocusTrap";

interface ModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: () => void;
    title?: string;
    body?: React.ReactElement;
    footer?: React.ReactElement;
    actionLabel: string;
    disabled?: boolean;
    secondaryAction?: () => void;
    secondaryActionLabel?: string;
    danger?: boolean;
    // Narrow dialogs (e.g. search) hug their content on desktop
    narrow?: boolean;
}

const Modal: React.FC<ModalProps> = ({
    isOpen,
    onClose,
    onSubmit,
    title,
    body,
    footer,
    actionLabel,
    disabled,
    secondaryAction,
    secondaryActionLabel: secondaryActionLabel,
    danger,
    narrow,
}) => {
    // Starts hidden even when it's mounted already open (popups whose code is
    // fetched on demand), or the first opening wouldn't animate
    const [showModal, setShowModal] = useState(false);

    useEffect(() => {
        setShowModal(isOpen);
    }, [isOpen]);

    const handleClose = useCallback(() => {
        if (disabled) {
            return;
        }

        setShowModal(false);
        setTimeout(() => { 
            onClose();
        }, 200); // matches the modal transition
    }, [disabled, onClose])

    // Move keyboard focus into the dialog when it opens (first field, else the
    // dialog itself) and give it back to whatever opened it when it closes
    const dialogRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!isOpen) {
            return;
        }
        const opener = document.activeElement as HTMLElement | null;
        const dialog = dialogRef.current;
        // On phones, focusing a field pops up the keyboard (or a dropdown's
        // picker) the moment the popup opens, so only focus the dialog itself.
        // On desktop, focus the first text field; never a dropdown or tick box.
        const touch = window.matchMedia('(pointer: coarse)').matches;
        const first = touch
            ? null
            : dialog?.querySelector<HTMLElement>('input:not([disabled]):not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea:not([disabled])');
        // preventScroll: focusing mid-animation made the page jump
        (first ?? dialog)?.focus({ preventScroll: true });
        return () => {
            if (opener && document.contains(opener)) {
                opener.focus();
            }
        };
    }, [isOpen]);

    useFocusTrap(dialogRef, isOpen);

    // Close on Escape
    useEffect(() => {
        if (!isOpen) {
            return;
        }

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                handleClose();
            }
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, handleClose]);

    const handleSubmit = useCallback(() => {
        if (disabled) {
            return;
        }

        // A main button that only closes (Done) fades out like the cross
        (onSubmit === onClose ? handleClose : onSubmit)();
    }, [disabled, onSubmit, onClose, handleClose]);

    const handleSecondaryAction = useCallback(() => {
        if (disabled || !secondaryAction) {
            return;
        }

        (secondaryAction === onClose ? handleClose : secondaryAction)();
    }, [disabled, secondaryAction, onClose, handleClose]);

    if (!isOpen) {
        return null;
    }

    return (
        <>
            <div
                onClick={handleClose}
                className={`
                    flex
                    flex-col
                    justify-start
                    md:pt-[8vh]
                    items-center
                    overflow-x-hidden
                    overflow-y-auto
                    fixed
                    inset-0
                    z-50
                    outline-none
                    focus:outline-none
                    transition-[background-color,backdrop-filter]
                    duration-200
                    ease-out
                    motion-reduce:transition-none
                    ${showModal ? 'bg-[#0d1b3a]/50 backdrop-blur-[2px]' : 'bg-[#0d1b3a]/0 backdrop-blur-0'}
                    min-h-[100dvh]
                `}
            >
                <div
                    ref={dialogRef}
                    tabIndex={-1}
                    role="dialog"
                    aria-modal="true"
                    aria-label={title}
                    onClick={(e) => e.stopPropagation()}
                    // Enter in a field does the main action (log in, next, send), like a normal form
                    onKeyDown={(e) => {
                        const target = e.target as HTMLElement;
                        if (
                            e.key === 'Enter' &&
                            !e.nativeEvent.isComposing &&
                            target.tagName === 'INPUT' &&
                            !['checkbox', 'radio', 'button', 'submit', 'file'].includes((target as HTMLInputElement).type) &&
                            target.dataset.enterSubmit !== 'false'
                        ) {
                            e.preventDefault();
                            handleSubmit();
                        }
                    }}
                    className={`
                        relative
                        w-full
                        md:w-[92vw]
                        ${narrow ? 'md:max-w-[460px]' : 'md:max-w-2xl'}
                        m-0
                        md:mx-6
                        md:mb-6
                        h-[100dvh]
                        md:h-auto
                        md:max-h-[84vh]
                        md:min-h-0
                    `}
                >
                    {/* Content */}
                    <div
                        className={`
                            transition-[opacity,transform]
                            flex
                            h-full
                            flex-col
                            md:h-auto
                            md:max-h-[84vh]
                            duration-200
                            ease-out
                            motion-reduce:transition-none
                            ${showModal ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-2 scale-[0.98] opacity-0'}
                        `}
                    >
                        <div
                            className="
                                relative
                                min-h-0
                                flex-1
                                md:h-auto
                                md:max-h-[84vh]
                                border-0
                                rounded-none
                                md:rounded-[1.25rem]
                                relative
                                flex
                                flex-col
                                w-full
                                bg-[#ffffff]
                                border
                                border-line
                                shadow-[0_40px_80px_-40px_rgba(0,30,80,0.55)]
                                outline-none
                                focus:outline-none
                                overflow-hidden
                            "
                        >
                            {/* Header */}
                            <header
                                className="
                                    flex
                                    items-center
                                    px-6
                                    py-4
                                    rounded-t
                                    justify-center
                                    relative
                                    border-b
                                    border-line
                                    bg-white
                                "
                            >
                                <button
                                    type="button"
                                    aria-label="Close"
                                    onClick={handleClose}
                                    className="
                                        grid
                                        h-11
                                        w-11
                                        place-items-center
                                        rounded-full
                                        text-ink
                                        hover:bg-band
                                        transition
                                        absolute
                                        right-3
                                    "
                                >
                                    <IoMdClose size={18} aria-hidden="true" />
                                </button>
                                <h2 className="text-lg font-bold text-ink">
                                    {title}
                                </h2>
                            </header>
                            {/* Body */}
                            <div className="relative min-h-0 flex-1 overflow-y-auto p-6 md:p-7">
                                {body}
                            </div>
                            {/* Footer */}
                            <footer className="flex flex-col gap-2 border-t border-line p-6 pt-5">
                                <div
                                    className="
                                        flex
                                        flex-row
                                        items-stretch
                                        gap-4
                                        w-full
                                    "
                                >
                                    {secondaryAction && secondaryActionLabel && (
                                        <Button
                                            outline
                                            disabled={disabled}
                                            label={secondaryActionLabel}
                                            onClick={handleSecondaryAction}
                                        />
                                    )}
                                    <Button
                                        disabled={disabled}
                                        danger={danger}
                                        label={actionLabel}
                                        onClick={handleSubmit}
                                    />
                                </div>
                                {footer}
                            </footer>
                        </div>
                    </div>
                </div>
            </div>
        </>
    )
}

export default Modal;