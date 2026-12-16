'use client';

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { Range } from "react-date-range";
import { formatISO } from "date-fns";
import queryString from "query-string";

import Modal from "./Modal";
import Heading from "../Heading";

import useSearchModal from "@/app/hooks/useSearchModal";
import Calendar from "../inputs/Calendar";
import Counter from "../inputs/Counter";
import { SearchQueryParams } from "@/app/types";

enum STEPS {
    DATE = 0,
    INFO = 1,
}

const SearchModal = () => {
    const router = useRouter();
    const searchParams = useSearchParams();
    const searchModal = useSearchModal();

    const [step, setStep] = useState(STEPS.DATE);
    const [guestCount, setGuestCount] = useState(1);
    const [roomCount, setRoomCount] = useState(1);
    const [bathroomCount, setBathroomCount] = useState(1);
    const [dateRange, setDateRange] = useState<Range>({
        startDate: new Date(),
        endDate: new Date(),
        key: "selection",
    });

    const onBack = useCallback(() => {
        setStep((value) => value - 1);
    }, []);

    const onNext = useCallback(() => {
        setStep((value) => value + 1);
    }, []);

    const onSubmit = useCallback(async () => {
        if (step !== STEPS.INFO) {
            return onNext();
        } 

        let currentQuery = {};

        if (searchParams) {
            currentQuery = queryString.parse(searchParams.toString());
        }
        
        const updatedQuery: SearchQueryParams = {
            ...currentQuery,
            guestCount,
            roomCount,
            bathroomCount,
        };

        delete updatedQuery.locationValue;

        if (dateRange.startDate) {
            updatedQuery.startDate = formatISO(dateRange.startDate);
        }

        if (dateRange.endDate) {
            updatedQuery.endDate = formatISO(dateRange.endDate);
        }

        const url = queryString.stringifyUrl({
            url: '/',
            query: updatedQuery,
        }, { skipNull: true });

        setStep(STEPS.DATE);
        searchModal.onClose();

        router.push(url);
    }, [
        step,
        searchModal,
        guestCount,
        roomCount,
        bathroomCount,
        dateRange,
        searchParams,
        onNext,
        router,
    ]);

    const actionLabel = useMemo(() => {
        if (step === STEPS.INFO) {
            return 'Search';
        };

        return 'Next';
    }, [step]);
    
    const secondaryActionLabel = useMemo(() => {
        if (step === STEPS.DATE) {
            return undefined;
        }

        return 'Back';
    }, [step]);

    // BODY CONTENT
    let bodyContent = (
        <div className="flex flex-col gap-8">
            <Heading
                title="Select your dates"
                subtitle="Choose your check-in and check-out dates to see available homes."
            />
            <Calendar
                value={dateRange}
                onChange={(value) => setDateRange(value.selection)}
            />
        </div>
    );

    if (step === STEPS.INFO) {
        bodyContent = (
            <div className="flex flex-col gap-8">
                <Heading 
                    title="Guest details"
                    subtitle="Tell us a little about your stay so we can match the right home."
                />
                <Counter 
                    title="Guests"
                    subtitle="How many guests are you bringing?"
                    value={guestCount}
                    onChange={(guestCount) => setGuestCount(guestCount)}
                />
                <Counter 
                    title="Rooms"
                    subtitle="How many rooms are you looking for?"
                    value={roomCount}
                    onChange={(roomCount) => setRoomCount(roomCount)}
                />
                <Counter 
                    title="Bathrooms"
                    subtitle="How many bathrooms do you want?"
                    value={bathroomCount}
                    onChange={(bathroomCount) => setBathroomCount(bathroomCount)}
                />
            </div>
        )
    }

    return (
        <Modal
            isOpen={searchModal.isOpen}
            onClose={searchModal.onClose}
            onSubmit={onSubmit}
            title="Search"
            actionLabel={actionLabel}
            secondaryAction={step === STEPS.DATE ? undefined : onBack}
            secondaryActionLabel={secondaryActionLabel}
            body={bodyContent}
        />
    )
}

export default SearchModal