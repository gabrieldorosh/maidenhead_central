'use client';

import Link from 'next/link';

import { FcGoogle } from 'react-icons/fc';
import { signIn } from 'next-auth/react';
import { useCallback, useState } from 'react';
import { FieldValues, SubmitHandler, useForm } from 'react-hook-form';

import useRegisterModal from '../../hooks/useRegisterModal';
import useLogInModal from '@/app/hooks/useLogInModal';
import Modal from './Modal';
import Heading from '../Heading';
import Input from '../inputs/Input';
import toast from 'react-hot-toast';
import Button from '../Button';
import { useRouter } from 'next/navigation';
import { VERIFICATION_ERRORS, WRONG_LOGIN_ERROR } from '@/app/libs/emailVerificationMessages';

// A small shake, so a wrong password is hard to miss
const shake = (field: HTMLElement | null) => {
    if (!field || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    field.animate(
        [0, -7, 6, -4, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
        { duration: 360, easing: 'ease-in-out' }
    );
};

const LogInModal = () => {
    const router = useRouter();

    const registerModal = useRegisterModal();
    const logInModal = useLogInModal();

    const [isLoading, setIsLoading] = useState(false);

    const {
        register,
        handleSubmit,
        setError,
        formState: { errors },
    } = useForm<FieldValues>({
        defaultValues: {
            email: '',
            password: '',
        }
    });

    const onSubmit: SubmitHandler<FieldValues> = (data) => {
        setIsLoading(true);

        signIn('credentials', {
            ...data,
            redirect: false,
        })
        .then((callback) => {
            setIsLoading(false);

            if (callback?.ok) {
                toast.success("You're logged in.");
                router.refresh();
                logInModal.onClose();
            }

            if (callback?.error === WRONG_LOGIN_ERROR) {
                setError('password', { message: "That email or password isn't right. Please try again." });
                shake(document.getElementById('password'));
            } else if (callback?.error) {
                // Give people time to read where the confirmation link went
                toast.error(callback.error, {
                    duration: VERIFICATION_ERRORS.includes(callback.error) ? 10000 : undefined,
                });
            }
        })
    };

    const toggle = useCallback(() => {
        logInModal.onClose();
        registerModal.onOpen();
    }, [logInModal, registerModal]);

    const bodyContent = (
        <div className="flex flex-col gap-4">
            <Heading 
                title="Welcome back"
                subtitle="Log in to see your trips and saved homes."
            />
            <Input 
                id="email"
                label="Email"
                type="email"
                autoComplete="email"
                disabled={isLoading}
                register={register}
                errors={errors}
                required
            />
            <Input 
                id="password"
                type="password"
                label="Password"
                autoComplete="current-password"
                disabled={isLoading}
                register={register}
                errors={errors}
                required
            />
            <Link href="/forgot-password" onClick={logInModal.onClose} className="-mt-1 self-start text-sm font-semibold text-primary hover:underline">
                Forgot your password?
            </Link>
        </div>
    )

    const footerContent = (
        <div className="flex flex-col gap-4 mt-3">
            {/* Social Logins */} 
            <hr />
            <Button 
                outline
                label="Continue with Google"
                icon={FcGoogle}
                onClick={() => signIn('google')}
            />
            <div
                className="
                    text-neutral-500
                    text-center
                    mt-4
                    font-light
                "
            >
                <div 
                    className="
                        justify-center 
                        flex 
                        flex-row 
                        items-center 
                        gap-2
                    "
                >
                    <div>
                        New to Maidenhead Central?
                    </div>
                    <div 
                        onClick={toggle}
                        className="
                            text-neutral-800 
                            cursor-pointer 
                            hover:underline
                        "
                    >
                        Create an account
                    </div>
                </div>
            </div>
        </div>
    )

    return (
        <Modal
            disabled={isLoading}
            isOpen={logInModal.isOpen}
            title="Log in"
            actionLabel="Log in"
            onClose={logInModal.onClose}
            onSubmit={handleSubmit(onSubmit)}
            body={bodyContent}
            footer={footerContent}
        />
    )
}

export default LogInModal;