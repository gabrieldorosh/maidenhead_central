'use client';

import axios from 'axios';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { FieldValues, SubmitHandler, useForm } from 'react-hook-form';

import useRentModal from '@/app/hooks/useRentModal';
import Modal from './Modal';
import Heading from '../Heading';
import Counter from '../inputs/Counter';
import ImageUpload from '../inputs/ImageUpload';
import Input from '../inputs/Input';

enum STEPS {
    ADDRESS = 0,
    ROOMS = 1,
    PHOTO = 2,
    DESCRIPTION = 3,
    PRICE = 4,
}

const STEP_FIELDS: Record<STEPS, string[]> = {
    [STEPS.ADDRESS]: ['title', 'addressLine1', 'town', 'postcode'],
    [STEPS.ROOMS]: [],
    [STEPS.PHOTO]: ['imageSrc'],
    [STEPS.DESCRIPTION]: ['description'],
    [STEPS.PRICE]: ['price', 'minStay'],
};

const UK_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;

// Add a property in five short steps. It's created hidden, so photos and
// details can be finished before guests see it.
const RentModal = () => {
    const router = useRouter();
    const rentModal = useRentModal();

    const [step, setStep] = useState(STEPS.ADDRESS);
    const [isLoading, setIsLoading] = useState(false);

    const {
        register,
        handleSubmit,
        setValue,
        watch,
        trigger,
        formState: { errors },
        reset,
    } = useForm<FieldValues>({
        defaultValues: {
            title: '',
            addressLine1: '',
            addressLine2: '',
            town: 'Maidenhead',
            postcode: '',
            guestCount: 2,
            roomCount: 1,
            bathroomCount: 1,
            imageSrc: '',
            description: '',
            price: '',
            minStay: 2,
        },
    });

    const guestCount = watch('guestCount');
    const roomCount = watch('roomCount');
    const bathroomCount = watch('bathroomCount');
    const imageSrc = watch('imageSrc');

    register('imageSrc', { required: 'Add a cover photo to continue' });

    const setCustomValue = (id: string, value: unknown) => {
        setValue(id, value, { shouldDirty: true, shouldTouch: true, shouldValidate: true });
    };

    const onBack = () => setStep((value) => value - 1);

    const onSubmit: SubmitHandler<FieldValues> = async (data) => {
        if (step !== STEPS.PRICE) {
            if (await trigger(STEP_FIELDS[step])) setStep((value) => value + 1);
            return;
        }

        setIsLoading(true);
        try {
            const { data: listing } = await axios.post('/api/listings', data);
            toast.success('Property added. It stays hidden until you publish it.');
            reset();
            setStep(STEPS.ADDRESS);
            rentModal.onClose();
            router.push(`/listings/${listing.id}/manage`);
        } catch (error) {
            const message = axios.isAxiosError(error) ? error.response?.data?.error : null;
            toast.error(message || "Couldn't add the property. Try again.");
        } finally {
            setIsLoading(false);
        }
    };

    const stepLabel = <p className="mb-2 text-sm font-semibold text-primary">Step {step + 1} of 5</p>;
    let bodyContent: React.ReactElement;

    if (step === STEPS.ADDRESS) {
        bodyContent = (
            <div className="flex flex-col gap-5">
                <div>{stepLabel}<Heading title="Name and address" subtitle="The address is private. Guests only get it in their check-in email." /></div>
                <Input id="title" label="Name shown to guests" hint="For example, Stonefield Park" required requiredMessage="Enter a name for the property"
                    register={register} errors={errors} disabled={isLoading} />
                <Input id="addressLine1" label="Address line 1" required requiredMessage="Enter the first line of the address" autoComplete="address-line1"
                    register={register} errors={errors} disabled={isLoading} />
                <Input id="addressLine2" label="Address line 2" autoComplete="address-line2" register={register} errors={errors} disabled={isLoading} />
                <div className="grid gap-5 sm:grid-cols-2">
                    <Input id="town" label="Town" required requiredMessage="Enter the town" autoComplete="address-level2"
                        register={register} errors={errors} disabled={isLoading} />
                    <Input id="postcode" label="Postcode" required requiredMessage="Enter the postcode" autoComplete="postal-code"
                        rules={{ pattern: { value: UK_POSTCODE, message: 'Enter a UK postcode like SL6 1AA' } }}
                        register={register} errors={errors} disabled={isLoading} />
                </div>
            </div>
        );
    } else if (step === STEPS.ROOMS) {
        bodyContent = (
            <div className="flex flex-col gap-6">
                <div>{stepLabel}<Heading title="Rooms and guests" subtitle="You can change these later in the listing settings." /></div>
                <Counter title="Guests" subtitle="The most people who can stay" value={guestCount} onChange={(value) => setCustomValue('guestCount', value)} />
                <hr className="border-line" />
                <Counter title="Bedrooms" subtitle="Rooms with a bed" value={roomCount} onChange={(value) => setCustomValue('roomCount', value)} />
                <hr className="border-line" />
                <Counter title="Bathrooms" subtitle="Including shower rooms" value={bathroomCount} onChange={(value) => setCustomValue('bathroomCount', value)} />
            </div>
        );
    } else if (step === STEPS.PHOTO) {
        bodyContent = (
            <div className="flex flex-col gap-5">
                <div>{stepLabel}<Heading title="Cover photo" subtitle="One wide, bright photo for now. You can add the rest from the listing settings." /></div>
                <ImageUpload value={imageSrc} onChange={(value) => setCustomValue('imageSrc', value)} />
                {errors.imageSrc && <p className="text-sm font-medium text-rose-700">{String(errors.imageSrc.message)}</p>}
            </div>
        );
    } else if (step === STEPS.DESCRIPTION) {
        bodyContent = (
            <div className="flex flex-col gap-4">
                <div>{stepLabel}<Heading title="Describe the home" subtitle="What guests should know: layout, parking, how far the station and the river are." /></div>
                <div>
                    <label htmlFor="description" className="mb-1.5 block text-sm font-semibold text-ink">Description</label>
                    <p className="mb-1.5 text-sm text-slate-600">You can use Markdown: **bold**, *italic*, lists starting with -, and ## headings.</p>
                    <textarea
                        id="description"
                        rows={6}
                        disabled={isLoading}
                        {...register('description', { required: 'Write a short description for guests' })}
                        aria-invalid={errors.description ? true : undefined}
                        className={`w-full rounded-xl border p-4 text-base outline-none transition focus:ring-4 ${errors.description ? 'border-rose-600 focus:ring-rose-100' : 'border-line focus:border-primary focus:ring-primary/15'}`}
                    />
                    {errors.description && <p className="mt-1.5 text-sm font-medium text-rose-700">{String(errors.description.message)}</p>}
                </div>
            </div>
        );
    } else {
        bodyContent = (
            <div className="flex flex-col gap-5">
                <div>{stepLabel}<Heading title="Price and minimum stay" subtitle="Guests see the nightly price. They can't book fewer nights than the minimum." /></div>
                <div className="grid gap-5 sm:grid-cols-2">
                    <Input id="price" label="Price per night" formatPrice type="number" required requiredMessage="Enter the price per night"
                        rules={{ valueAsNumber: true, min: { value: 1, message: 'The price must be at least £1' } }}
                        register={register} errors={errors} disabled={isLoading} />
                    <Input id="minStay" label="Minimum stay (nights)" type="number" required requiredMessage="Enter the minimum number of nights"
                        rules={{ valueAsNumber: true, min: { value: 1, message: 'The minimum stay is at least 1 night' } }}
                        register={register} errors={errors} disabled={isLoading} />
                </div>
            </div>
        );
    }

    return (
        <Modal
            isOpen={rentModal.isOpen}
            onClose={rentModal.onClose}
            onSubmit={handleSubmit(onSubmit)}
            actionLabel={step === STEPS.PRICE ? (isLoading ? 'Adding…' : 'Add property') : 'Next'}
            secondaryActionLabel={step === STEPS.ADDRESS ? undefined : 'Back'}
            secondaryAction={step === STEPS.ADDRESS ? undefined : onBack}
            title="Add a property"
            body={bodyContent}
            disabled={isLoading}
        />
    );
};

export default RentModal;
