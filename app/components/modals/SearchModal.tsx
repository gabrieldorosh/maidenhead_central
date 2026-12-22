'use client';

import { useRouter, useSearchParams } from "next/navigation";
import { CHECK_IN_PASSED, checkInHasPassed, emptyRange, isRealDate } from "@/app/libs/dateRange";
import { useCallback, useMemo, useState } from "react";
import { Range } from "react-date-range";
import { formatISO } from "date-fns";
import queryString from "query-string";

import Modal from "./Modal";
import Heading from "../Heading";

import useSearchModal from "@/app/hooks/useSearchModal";
import useUkToday from "@/app/hooks/useUkToday";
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
    const [dateRange, setDateRange] = useState<Range>(emptyRange);
    // Dates picked earlier in a tab left open overnight can go out of date
    const datesPassed = checkInHasPassed(dateRange, useUkToday());
    const selectableRange = useMemo(() => (datesPassed ? emptyRange() : dateRange), [datesPassed, dateRange]);

    const onBack = useCallback(() => {
        setStep((value) => value - 1);
    }, []);

    const onNext = useCallback(() => {
        setStep((value) => value + 1);
    }, []);

    const onSubmit = useCallback(async () => {
        if (step !== STEPS.INFO) {
            // Dates are optional: moving on without new ones searches without dates
            if (datesPassed) {
                setDateRange(emptyRange());
            }
            return onNext();
        }

        if (datesPassed) {
            return setStep(STEPS.DATE);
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

        if (isRealDate(dateRange.startDate)) {
            updatedQuery.startDate = formatISO(dateRange.startDate);
        }

        if (isRealDate(dateRange.endDate)) {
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
        datesPassed,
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
        <div className="flex flex-col gap-4">
            <Heading
                title="Select your dates"
                subtitle={datesPassed ? CHECK_IN_PASSED : "Pick your check-in and check-out days."}
            />
            <Calendar
                value={selectableRange}
                onChange={(value) => setDateRange(value.selection)}
            />
        </div>
    );

    if (step === STEPS.INFO) {
        bodyContent = (
            <div className="flex flex-col gap-8">
                <Heading 
                    title="Who's coming?"
                    subtitle="We'll show the homes that fit."
                />
                <Counter 
                    title="Guests"
                    subtitle="Adults and children"
                    value={guestCount}
                    onChange={(guestCount) => setGuestCount(guestCount)}
                />
                <Counter 
                    title="Bedrooms"
                    subtitle="At least this many"
                    value={roomCount}
                    onChange={(roomCount) => setRoomCount(roomCount)}
                />
                <Counter 
                    title="Bathrooms"
                    subtitle="At least this many"
                    value={bathroomCount}
                    onChange={(bathroomCount) => setBathroomCount(bathroomCount)}
                />
            </div>
        )
    }

    return (
        <Modal
            narrow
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