'use client';

import { PublicUser, SafeListing, SafeUser } from "@/app/types";
import Container from "@/app/components/Container";
import Heading from "@/app/components/Heading";
import IcsUrlManager from "@/app/components/IcsUrlManager";
import IcalExportManager from "@/app/components/IcalExportManager";
import ListingVisibilityControl from "@/app/components/listings/ListingVisibilityControl";
import { visibilityOf } from "@/app/libs/listingVisibility";
import GuestInfoManager from "@/app/components/GuestInfoManager";
import Button from "@/app/components/Button";
import SimpleInput from "@/app/components/inputs/SimpleInput";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { IoChevronBack, IoEyeOutline } from "react-icons/io5";
import { useForm, FieldValues, SubmitHandler } from "react-hook-form";
import axios from "axios";
import { toast } from "react-hot-toast";
import { categories } from "@/app/libs/categories";
import useCountries from "@/app/hooks/useCountries";

interface ListingManageClientProps {
    listing: SafeListing & {
        user: PublicUser;
    };
}

const ListingManageClient: React.FC<ListingManageClientProps> = ({
    listing,
}) => {
    const router = useRouter();
    const { getAll } = useCountries();
    const [currentIcsUrl, setCurrentIcsUrl] = useState(listing.icsUrl);
    const [isLoading, setIsLoading] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState(listing.category);
    const [selectedLocation, setSelectedLocation] = useState(listing.locationValue);

    const {
        register,
        handleSubmit,
        setValue,
        formState: { errors, isDirty }
    } = useForm<FieldValues>({
        defaultValues: {
            category: listing.category,
            locationValue: listing.locationValue,
            guestCount: listing.guestCount,
            roomCount: listing.roomCount,
            bathroomCount: listing.bathroomCount,
            price: listing.price,
            minStay: listing.minStay || 2
        }
    });

    // Check form for changes
    const hasChanges = isDirty || 
        selectedCategory !== listing.category || 
        selectedLocation !== listing.locationValue;

    const handleIcsUrlUpdate = (newUrl: string | null) => {
        setCurrentIcsUrl(newUrl);
    };

    const handleBackToListings = () => {
        router.push('/listings');
    };

    const handleViewListing = () => {
        router.push(`/listings/${listing.id}`);
    };

    const onSubmit: SubmitHandler<FieldValues> = async (data) => {
        if (isLoading) return;
        setIsLoading(true);
        
        try {
            await axios.patch(`/api/listings/${listing.id}`, {
                category: selectedCategory,
                locationValue: selectedLocation,
                guestCount: data.guestCount,
                roomCount: data.roomCount,
                bathroomCount: data.bathroomCount,
                price: data.price,
                minStay: data.minStay
            });
            
            toast.success('Listing updated successfully');
            router.refresh(); // refresh page to reflect changes
        } catch (error) {
            console.error('Error updating listing:', error);
            toast.error('Failed to update listing');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Container>
            <section className="mt-4 surface-card mx-auto max-w-screen-xl p-6 md:mt-6 md:p-8">
                <div className="flex flex-col gap-6">
                    <div className="flex flex-col gap-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <button 
                                onClick={handleBackToListings}
                                className="
                                    inline-flex
                                    items-center
                                    flex
                                    gap-1
                                    rounded-full
                                    border
                                    border-[#d8cdbb]
                                    bg-white/80
                                    px-3
                                    py-1.5
                                    text-sm
                                    font-medium
                                    text-slate-600
                                    transition-colors
                                    hover:text-slate-900
                                "
                            >
                                <IoChevronBack size={16} />
                                Back to My Listings
                            </button>
                            
                            <button 
                                onClick={handleViewListing}
                                className="
                                    inline-flex
                                    items-center
                                    gap-2
                                    rounded-full
                                    border
                                    border-primary
                                    bg-primary
                                    px-4
                                    py-2
                                    text-sm
                                    text-white
                                    shadow-[0_10px_22px_-16px_rgba(17,36,46,0.65)]
                                    transition-colors
                                    hover:bg-[#174750]
                                "
                            >
                                <IoEyeOutline size={16} />
                                View Listing
                            </button>
                        </div>
                        <Heading
                            level={1}
                            title={`Manage "${listing.title}"`}
                            subtitle="Configure your listing settings, nightly rate, and calendar sync."
                        />
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Listing Info Card */}
                        <div className="surface-soft p-6">
                            <h2 className="section-title mb-4 text-2xl font-semibold">Listing Settings</h2>
                            
                            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                                {/* Editable fields */}
                                <div className="space-y-4">
                                    <div className="grid grid-cols-3 gap-4 items-center">
                                        <label className="text-sm font-medium text-slate-700">Category:</label>
                                        <div className="col-span-2">
                                            <SimpleInput
                                                id="category"
                                                isDropdown
                                                options={categories.map(cat => ({ value: cat.label, label: cat.label }))}
                                                value={selectedCategory}
                                                onChange={(value) => {
                                                    setSelectedCategory(value);
                                                    setValue('category', value, { shouldDirty: true });
                                                }}
                                                register={register}
                                                errors={errors}
                                                placeholder="Select category"
                                                required
                                            />
                                        </div>
                                    </div>
                                    
                                    <div className="grid grid-cols-3 gap-4 items-center">
                                        <label className="text-sm font-medium text-slate-700">Location:</label>
                                        <div className="col-span-2">
                                            <SimpleInput
                                                id="locationValue"
                                                isDropdown
                                                options={getAll().map(country => ({ value: country.value, label: `${country.flag} ${country.label}` }))}
                                                value={selectedLocation}
                                                onChange={(value) => {
                                                    setSelectedLocation(value);
                                                    setValue('locationValue', value, { shouldDirty: true });
                                                }}
                                                register={register}
                                                errors={errors}
                                                placeholder="Select country"
                                                required
                                            />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-3 gap-4 items-center">
                                        <label className="text-sm font-medium text-slate-700">Max Guests:</label>
                                        <div className="col-span-2">
                                            <SimpleInput
                                                id="guestCount"
                                                type="number"
                                                required
                                                register={register}
                                                errors={errors}
                                                placeholder="Number of guests"
                                            />
                                        </div>
                                    </div>
                                    
                                    <div className="grid grid-cols-3 gap-4 items-center">
                                        <label className="text-sm font-medium text-slate-700">Bedrooms:</label>
                                        <div className="col-span-2">
                                            <SimpleInput
                                                id="roomCount"
                                                type="number"
                                                required
                                                register={register}
                                                errors={errors}
                                                placeholder="Number of bedrooms"
                                            />
                                        </div>
                                    </div>
                                    
                                    <div className="grid grid-cols-3 gap-4 items-center">
                                        <label className="text-sm font-medium text-slate-700">Bathrooms:</label>
                                        <div className="col-span-2">
                                            <SimpleInput
                                                id="bathroomCount"
                                                type="number"
                                                required
                                                register={register}
                                                errors={errors}
                                                placeholder="Number of bathrooms"
                                            />
                                        </div>
                                    </div>
                                    
                                    <div className="grid grid-cols-3 gap-4 items-center">
                                        <label className="text-sm font-medium text-slate-700">Price per Night:</label>
                                        <div className="col-span-2">
                                            <SimpleInput
                                                id="price"
                                                type="number"
                                                formatPrice
                                                required
                                                register={register}
                                                errors={errors}
                                                placeholder="Price in pounds"
                                            />
                                        </div>
                                    </div>
                                    
                                    <div className="grid grid-cols-3 gap-4 items-center">
                                        <label className="text-sm font-medium text-slate-700">Minimum Stay:</label>
                                        <div className="col-span-2">
                                            <SimpleInput
                                                id="minStay"
                                                type="number"
                                                required
                                                register={register}
                                                errors={errors}
                                                placeholder="Minimum nights"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Save button */}
                                <Button
                                    type="submit"
                                    disabled={!hasChanges || isLoading}
                                    label={isLoading ? "Saving..." : "Save Changes"}
                                />
                            </form>

                            {/* Uneditable Fields */}
                            <div className="mt-6 border-t border-[#ddd1be] pt-4">
                                <div className="space-y-2 text-sm text-slate-600">
                                    <p><span className="font-medium">Created:</span> {new Date(listing.createdAt).toLocaleDateString()}</p>
                                    {listing.lastIcsSyncAt && (
                                        <p><span className="font-medium">Last Sync:</span> {new Date(listing.lastIcsSyncAt).toLocaleString()}</p>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-col gap-6">
                            <div className="surface-soft p-5 md:p-6">
                                <ListingVisibilityControl
                                    listingId={listing.id}
                                    visibility={visibilityOf(listing)}
                                />
                            </div>

                            {/* Calendar Sync Card */}
                            <div className="surface-soft p-5 md:p-6">
                                <IcsUrlManager 
                                    listingId={listing.id}
                                    currentIcsUrl={currentIcsUrl || ''}
                                    onUpdate={handleIcsUrlUpdate}
                                />
                            </div>

                            <div className="surface-soft p-5 md:p-6">
                                <IcalExportManager
                                    listingId={listing.id}
                                    currentToken={listing.icalExportToken}
                                />
                            </div>
                        </div>

                        {/* Check-in details for guests (#59) */}
                        <div className="surface-soft p-5 md:col-span-2 md:p-6">
                            <GuestInfoManager listingId={listing.id} />
                        </div>
                    </div>
                </div>
            </section>
        </Container>
    );
};

export default ListingManageClient;
