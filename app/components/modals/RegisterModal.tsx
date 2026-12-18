'use client';

import axios from 'axios';
import { AiFillGithub } from 'react-icons/ai';
import { FcGoogle } from 'react-icons/fc';
import { useCallback, useState } from 'react';
import { FieldValues, SubmitHandler, useForm } from 'react-hook-form';

import useRegisterModal from '../../hooks/useRegisterModal';
import useLogInModal from '@/app/hooks/useLogInModal';

import Modal from './Modal';
import Heading from '../Heading';
import Input from '../inputs/Input';
import toast from 'react-hot-toast';
import Button from '../Button';
import { emailRules, newPasswordRules } from '@/app/libs/formRules';
import { signIn } from 'next-auth/react';

const RegisterModal = () => {
    const registerModal = useRegisterModal();
    const logInModal = useLogInModal();
    const [isLoading, setIsLoading] = useState(false);

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<FieldValues>({
        defaultValues: {
            name: '',
            email: '',
            password: '',
        }
    });

    const onSubmit: SubmitHandler<FieldValues> = (data) => {
        setIsLoading(true);

        axios.post('/api/register', data)
            .then((response) => {
                registerModal.onClose();
                if (response.data?.verificationSent) {
                    toast.success(
                        `Account created. We've emailed a link to ${data.email}; click it to confirm your email, then sign in.`,
                        { duration: 10000 }
                    );
                } else {
                    toast.error(
                        "Account created, but we couldn't send the confirmation email. Sign in to get a new link.",
                        { duration: 10000 }
                    );
                    logInModal.onOpen();
                }
            })
            .catch((error) => {
                console.error(error);
                const message = axios.isAxiosError(error) ? error.response?.data?.error : null;
                toast.error(message || "An error occurred. Please try again later.");
            })
            .finally(() => {
                setIsLoading(false);
            });
    };

    const toggle = useCallback(() => {
        registerModal.onClose();
        logInModal.onOpen();
    }, [logInModal, registerModal]);

    const bodyContent = (
        <div className="flex flex-col gap-4">
            <Heading 
                title="Welcome to Maidenhead Central"
                subtitle="Create your account to request bookings and manage your trips."
            />
            <Input 
                id="name"
                label="Name"
                autoComplete="name"
                disabled={isLoading}
                register={register}
                errors={errors}
                required
            />
            <Input 
                id="email"
                label="Email"
                type="email"
                autoComplete="email"
                rules={emailRules}
                disabled={isLoading}
                register={register}
                errors={errors}
                required
            />
            <Input 
                id="password"
                type="password"
                label="Password"
                hint="At least 8 characters"
                autoComplete="new-password"
                rules={newPasswordRules}
                disabled={isLoading}
                register={register}
                errors={errors}
                required
            />
        </div>
    )

    const footerContent = (
        <div className="flex flex-col gap-4 mt-3">
            <hr />
            <Button 
                outline
                label="Sign up with Google"
                icon={FcGoogle}
                onClick={() => signIn('google')}
            />
            <Button 
                outline
                label="Sign up with GitHub"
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
                        Already have an account?
                    </div>
                    <div 
                        onClick={toggle}
                        className="
                            text-neutral-800 
                            cursor-pointer 
                            hover:underline
                        "
                    >
                        Log In
                    </div>
                </div>
            </div>
        </div>
    )

    return (
        <Modal
            disabled={isLoading}
            isOpen={registerModal.isOpen}
            title="Create Account"
            actionLabel="Create Account"
            onClose={registerModal.onClose}
            onSubmit={handleSubmit(onSubmit)}
            body={bodyContent}
            footer={footerContent}
        />
    )
}

export default RegisterModal;