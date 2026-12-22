'use client';

import axios from 'axios';
import Link from 'next/link';
import { useState } from 'react';
import { FieldValues, SubmitHandler, useForm } from 'react-hook-form';

import Button from '../components/Button';
import Heading from '../components/Heading';
import Input from '../components/inputs/Input';
import useLogInModal from '../hooks/useLogInModal';
import { newPasswordRules } from '../libs/formRules';
import { MIN_PASSWORD_LENGTH as MIN } from '../libs/passwordRules';

const ResetPasswordClient: React.FC<{ token: string }> = ({ token }) => {
    const logInModal = useLogInModal();
    const [isLoading, setIsLoading] = useState(false);
    const [done, setDone] = useState(false);
    const [error, setError] = useState<string | null>(token ? null : "This link doesn't work. Ask for a new one.");
    const { register, handleSubmit, getValues, formState: { errors } } = useForm<FieldValues>({ defaultValues: { password: '', confirm: '' } });

    const onSubmit: SubmitHandler<FieldValues> = async ({ password }) => {
        setIsLoading(true);
        setError(null);
        try {
            await axios.post('/api/password-reset/confirm', { token, password });
            setDone(true);
        } catch (err) {
            setError(axios.isAxiosError(err) && err.response?.data?.error ? err.response.data.error : 'Something went wrong. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 py-10">
            <div className="surface-card w-full max-w-md p-8 md:p-10">
                {done ? (
                    <div role="status" className="flex flex-col gap-6">
                        <Heading level={1} title="Password changed" subtitle="Your new password is set. Log in with it now." />
                        <Button label="Log in" onClick={logInModal.onOpen} />
                    </div>
                ) : (
                    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5" aria-label="Choose a new password" noValidate>
                        <Heading level={1} title="Choose a new password" />
                        <Input
                            id="password" label="New password" type="password" autoComplete="new-password" hint={`At least ${MIN} characters`}
                            disabled={isLoading || !token} register={register} errors={errors} required requiredMessage="Enter a new password"
                            rules={newPasswordRules}
                        />
                        <Input
                            id="confirm" label="Type it again" type="password" autoComplete="new-password"
                            disabled={isLoading || !token} register={register} errors={errors} required requiredMessage="Type your new password again"
                            rules={{ validate: (value) => value === getValues('password') || "The two passwords don't match" }}
                        />
                        {error && (
                            <p role="alert" className="text-sm font-medium text-rose-700">
                                {error}{' '}
                                <Link href="/forgot-password" className="font-semibold underline">Ask for a new link</Link>
                            </p>
                        )}
                        <Button type="submit" label={isLoading ? 'Saving…' : 'Save new password'} disabled={isLoading || !token} />
                    </form>
                )}
            </div>
        </div>
    );
};

export default ResetPasswordClient;
