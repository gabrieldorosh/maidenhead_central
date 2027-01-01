'use client';

import Link from 'next/link';

import { FcGoogle } from 'react-icons/fc';
import { signIn } from 'next-auth/react';
import { useCallback, useEffect, useState } from 'react';
import { FieldValues, SubmitHandler, useForm } from 'react-hook-form';

import { useRegisterModal } from '@/app/hooks/modals';
import { useLogInModal } from '@/app/hooks/modals';
import Modal from './Modal';
import Heading from '../Heading';
import Input from '../inputs/Input';
import toast from 'react-hot-toast';
import Button from '../Button';
import { useRouter } from 'next/navigation';
import { reportFromBrowser } from '@/app/libs/reportFromBrowser';
import { shake } from '@/app/libs/shake';
import { EMAIL_NOT_VERIFIED_ERROR, VERIFICATION_ERRORS, WRONG_LOGIN_ERROR } from '@/app/libs/emailVerificationMessages';
import {
    LOGIN_CODE_EXPIRED, LOGIN_CODE_LENGTH, LOGIN_CODE_RECENT, LOGIN_CODE_SENT, WRONG_LOGIN_CODE,
} from '@/app/libs/loginCodeMessages';

const LogInModal = () => {
    const router = useRouter();

    const registerModal = useRegisterModal();
    const logInModal = useLogInModal();

    const [isLoading, setIsLoading] = useState(false);
    // Where a host's login code went; null until their password is accepted
    const [codeSentTo, setCodeSentTo] = useState<string | null>(null);

    const {
        register,
        handleSubmit,
        setError,
        getValues,
        resetField,
        reset,
        formState: { errors },
    } = useForm<FieldValues>({
        defaultValues: {
            email: '',
            password: '',
            code: '',
        }
    });

    useEffect(() => {
        if (codeSentTo) document.getElementById('code')?.focus();
    }, [codeSentTo]);

    const logIn = ({ email, password, code }: FieldValues) => {
        setIsLoading(true);

        signIn('credentials', {
            email,
            password,
            ...(code ? { code } : {}),
            redirect: false,
        })
        .then((callback) => {
            setIsLoading(false);

            if (callback?.ok) {
                toast.success("You're logged in.");
                router.refresh();
                logInModal.onClose();
                setCodeSentTo(null);
                reset();
                return;
            }

            if (callback?.error === LOGIN_CODE_SENT || callback?.error === LOGIN_CODE_RECENT) {
                if (codeSentTo) {
                    resetField('code');
                    toast(callback.error === LOGIN_CODE_SENT
                        ? "We've sent a new code. The old one no longer works."
                        : 'We sent a code less than a minute ago. Check your spam folder too.');
                }
                setCodeSentTo(email);
            } else if (callback?.error === WRONG_LOGIN_CODE || callback?.error === LOGIN_CODE_EXPIRED) {
                setError('code', {
                    message: callback.error === WRONG_LOGIN_CODE
                        ? "That code isn't right. Use the one in the newest email."
                        : 'That code no longer works. Send a new one below.',
                });
                shake(document.getElementById('code'));
            } else if (callback?.error === WRONG_LOGIN_ERROR) {
                setError('password', { message: "That email or password isn't right. Please try again." });
                shake(document.getElementById('password'));
            } else if (callback?.error) {
                // Anything but "confirm your email" or "too many attempts" is a fault of ours
                if (callback.error !== EMAIL_NOT_VERIFIED_ERROR && !/^Too many attempts/.test(callback.error)) {
                    reportFromBrowser({ kind: 'login', message: callback.error });
                }
                // Give people time to read where the confirmation link went
                toast.error(callback.error, {
                    duration: VERIFICATION_ERRORS.includes(callback.error) ? 10000 : undefined,
                });
            }
        })
        .catch(() => {
            setIsLoading(false);
            toast.error('Something went wrong. Check your connection and try again.');
        })
    };

    const onSubmit: SubmitHandler<FieldValues> = (data) => logIn(codeSentTo ? data : { ...data, code: '' });

    const sendNewCode = () => logIn({ ...getValues(), code: '' });

    const startAgain = () => {
        setCodeSentTo(null);
        resetField('password');
        resetField('code');
    };

    const toggle = useCallback(() => {
        logInModal.onClose();
        registerModal.onOpen();
    }, [logInModal, registerModal]);

    const codeContent = (
        <div className="flex flex-col gap-4">
            <Heading
                title="Check your email"
                subtitle={`We sent a ${LOGIN_CODE_LENGTH}-digit code to ${codeSentTo}.`}
            />
            <Input
                id="code"
                label="Login code"
                inputMode="numeric"
                autoComplete="one-time-code"
                requiredMessage="Enter the code from the email"
                disabled={isLoading}
                register={register}
                errors={errors}
                required
            />
            <div className="-mt-1 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-primary">
                <button type="button" disabled={isLoading} onClick={sendNewCode} className="hover:underline">
                    Send a new code
                </button>
                <button type="button" disabled={isLoading} onClick={startAgain} className="hover:underline">
                    Use another account
                </button>
            </div>
        </div>
    )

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
            body={codeSentTo ? codeContent : bodyContent}
            footer={codeSentTo ? undefined : footerContent}
        />
    )
}

export default LogInModal;