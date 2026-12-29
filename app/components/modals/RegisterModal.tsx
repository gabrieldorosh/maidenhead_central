'use client';

import axios from 'axios';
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
import { shake } from '@/app/libs/shake';
import { MIN_PASSWORD_LENGTH } from '@/app/libs/passwordRules';
import { signIn } from 'next-auth/react';

const RegisterModal = () => {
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
                        `Account created. We've emailed a link to ${data.email}; open it to confirm your email, then log in.`,
                        { duration: 10000 }
                    );
                } else {
                    toast.error(
                        "Account created, but we couldn't send the confirmation email. Log in to get a new link.",
                        { duration: 10000 }
                    );
                    logInModal.onOpen();
                }
            })
            .catch((error) => {
                console.error(error);
                const message = axios.isAxiosError(error) ? error.response?.data?.error : null;
                // The email already has an account: say so under the box
                if (message && axios.isAxiosError(error) && error.response?.status === 409) {
                    setError('email', { message: `${message}. Log in instead, or use another email.` });
                    shake(document.getElementById('email'));
                    return;
                }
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
                subtitle="See your bookings in one place. You don't need an account to book."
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
                hint={`At least ${MIN_PASSWORD_LENGTH} characters`}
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
                    <button type="button" onClick={toggle} className="font-semibold text-primary hover:underline">
                        Log in
                    </button>
                </div>
            </div>
        </div>
    )

    return (
        <Modal
            disabled={isLoading}
            isOpen={registerModal.isOpen}
            title="Create account"
            actionLabel="Create account"
            onClose={registerModal.onClose}
            onSubmit={handleSubmit(onSubmit)}
            body={bodyContent}
            footer={footerContent}
        />
    )
}

export default RegisterModal;