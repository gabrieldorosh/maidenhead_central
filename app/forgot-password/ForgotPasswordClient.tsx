'use client';

import axios from 'axios';
import { useState } from 'react';
import { FieldValues, SubmitHandler, useForm } from 'react-hook-form';

import Button from '../components/Button';
import Heading from '../components/Heading';
import Input from '../components/inputs/Input';
import useLogInModal from '../hooks/useLogInModal';

const ForgotPasswordClient = () => {
    const logInModal = useLogInModal();
    const [isLoading, setIsLoading] = useState(false);
    const [sentTo, setSentTo] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const { register, handleSubmit, formState: { errors } } = useForm<FieldValues>({ defaultValues: { email: '' } });

    const onSubmit: SubmitHandler<FieldValues> = async ({ email }) => {
        setIsLoading(true);
        setError(null);
        try {
            await axios.post('/api/password-reset', { email });
            setSentTo(email);
        } catch (err) {
            setError(axios.isAxiosError(err) && err.response?.data?.error ? err.response.data.error : 'Something went wrong. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 py-10">
            <div className="surface-card w-full max-w-md p-8 md:p-10">
                {sentTo ? (
                    <div role="status" className="flex flex-col gap-6">
                        <Heading level={1} title="Check your email" subtitle={`If there's an account for ${sentTo}, we've sent a link to reset its password. It works for an hour. Check your spam folder if it doesn't arrive.`} />
                        <Button label="Back to log in" outline onClick={logInModal.onOpen} />
                    </div>
                ) : (
                    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5" aria-label="Reset your password" noValidate>
                        <Heading level={1} title="Forgot your password?" subtitle="Enter the email you sign in with and we'll send you a link to choose a new one." />
                        <Input id="email" label="Email" type="email" autoComplete="email" disabled={isLoading} register={register} errors={errors} required />
                        {error && <p role="alert" className="text-sm font-medium text-rose-700">{error}</p>}
                        <Button type="submit" label={isLoading ? 'Sending…' : 'Send reset link'} disabled={isLoading} />
                        <p className="text-center text-sm text-slate-600">
                            Signed up with Google? You can keep using that button, or use this form to add a password.
                        </p>
                    </form>
                )}
            </div>
        </div>
    );
};

export default ForgotPasswordClient;
