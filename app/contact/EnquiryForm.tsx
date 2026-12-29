'use client';

import axios from 'axios';
import { useState } from 'react';
import { FieldValues, SubmitHandler, useForm } from 'react-hook-form';

import Button from '../components/Button';
import Input from '../components/inputs/Input';
import { ENQUIRY_LIMITS } from '../libs/enquiries';

const field = 'w-full rounded-xl border border-field bg-white px-4 py-3 text-base text-ink outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/20';

const EnquiryForm: React.FC<{ homes: { id: string; title: string }[]; defaultListingId?: string; replyTime: string }> = ({ homes, defaultListingId, replyTime }) => {
    const [isLoading, setIsLoading] = useState(false);
    const [sent, setSent] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const { register, handleSubmit, reset, formState: { errors } } = useForm<FieldValues>({
        defaultValues: { name: '', email: '', phone: '', listingId: defaultListingId ?? '', message: '', website: '' },
    });

    const onSubmit: SubmitHandler<FieldValues> = async (values) => {
        setIsLoading(true);
        setError(null);
        try {
            await axios.post('/api/enquiries', values);
            setSent(true);
            reset();
        } catch (err) {
            setError(axios.isAxiosError(err) && err.response?.data?.error ? err.response.data.error : "We couldn't send your message. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    if (sent) {
        return (
            <div role="status" className="rounded-2xl bg-band p-6">
                <p className="font-bold text-ink">Thanks, your message is on its way.</p>
                <p className="mt-1 text-slate-700">We&apos;ll reply by email. {replyTime}</p>
                <button type="button" className="mt-3 text-sm font-semibold text-primary underline" onClick={() => setSent(false)}>Send another message</button>
            </div>
        );
    }

    const messageError = typeof errors.message?.message === 'string' ? errors.message.message : null;

    return (
        <form onSubmit={handleSubmit(onSubmit)} aria-label="Send us a message" className="flex flex-col gap-5" noValidate>
            <div className="grid gap-5 sm:grid-cols-2">
                <Input id="name" label="Your name" autoComplete="name" disabled={isLoading} register={register} errors={errors} required requiredMessage="Enter your name" />
                <Input
                    id="email" label="Email" type="email" autoComplete="email" disabled={isLoading} register={register} errors={errors} required
                    requiredMessage="Enter your email so we can reply"
                    rules={{ pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Enter a valid email address' } }}
                />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
                <Input id="phone" label="Phone" type="tel" autoComplete="tel" disabled={isLoading} register={register} errors={errors} />
                {homes.length > 0 && (
                    <div>
                        <label htmlFor="listingId" className="mb-1.5 block text-sm font-semibold text-ink">
                            Which home? <span className="font-normal text-slate-500">(optional)</span>
                        </label>
                        <select id="listingId" disabled={isLoading} className={`${field} min-h-[48px]`} {...register('listingId')}>
                            <option value="">Not sure / general question</option>
                            {homes.map((home) => <option key={home.id} value={home.id}>{home.title}</option>)}
                        </select>
                    </div>
                )}
            </div>
            <div>
                <label htmlFor="message" className="mb-1.5 block text-sm font-semibold text-ink">Message</label>
                <p id="message-hint" className="mb-1.5 text-sm text-slate-600">Dates and number of guests help us answer quickly.</p>
                <textarea
                    id="message" rows={6} disabled={isLoading} maxLength={ENQUIRY_LIMITS.message}
                    aria-invalid={messageError ? true : undefined}
                    aria-describedby={messageError ? 'message-hint message-error' : 'message-hint'}
                    className={`${field} ${messageError ? 'border-rose-600' : ''}`}
                    {...register('message', { required: 'Write your message', minLength: { value: 5, message: 'Write your message' } })}
                />
                {messageError && <p id="message-error" className="mt-1.5 text-sm font-medium text-rose-700">{messageError}</p>}
            </div>
            {/* Hidden from people; bots fill it in */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                <label htmlFor="website">Website</label>
                <input id="website" tabIndex={-1} autoComplete="off" {...register('website')} />
            </div>
            {error && <p role="alert" className="text-sm font-medium text-rose-700">{error}</p>}
            <div className="sm:w-56">
                <Button type="submit" label={isLoading ? 'Sending…' : 'Send message'} disabled={isLoading} />
            </div>
        </form>
    );
};

export default EnquiryForm;
