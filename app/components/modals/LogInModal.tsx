'use client';

import { AiFillGithub } from 'react-icons/ai';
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
import { VERIFICATION_ERRORS } from '@/app/libs/emailVerificationMessages';

const LogInModal = () => {
    const router = useRouter();

    const registerModal = useRegisterModal();
    const logInModal = useLogInModal();

    const [isLoading, setIsLoading] = useState(false);

    const {
        register,
        handleSubmit,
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
                toast.success("Signed in successfully.");
                router.refresh();
                logInModal.onClose();
            }

            if (callback?.error) {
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
                subtitle="Sign in to manage your stays, bookings, and saved homes."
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
            <Button 
                outline
                label="Continue with GitHub"
                icon={AiFillGithub}
                onClick={() => signIn('github')}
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
            title="Sign In"
            actionLabel="Sign In"
            onClose={logInModal.onClose}
            onSubmit={handleSubmit(onSubmit)}
            body={bodyContent}
            footer={footerContent}
        />
    )
}

export default LogInModal;