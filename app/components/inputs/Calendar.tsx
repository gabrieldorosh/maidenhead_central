'use client';

import React, { useMemo } from "react";
import { format, parseISO } from "date-fns";
import { DateRange, Range, RangeKeyDict } from "react-date-range";

import useUkToday from "@/app/hooks/useUkToday";
import { dayKey, endsOfRuns } from "@/app/libs/unbookableDays";

import 'react-date-range/dist/styles.css'; 
import 'react-date-range/dist/theme/default.css';

interface CalendarProps {
    value: Range;  
    onChange: (value: RangeKeyDict) => void;
    bookedDates?: Date[];
    tooShortDates?: Date[]; // free, but in a gap shorter than the minimum stay
}

const dayKeys = (days: Date[] = []) => new Set(days.map(dayKey));

const Calendar: React.FC<CalendarProps> = ({
    value,
    onChange,
    bookedDates,
    tooShortDates,
}) => {
    const ukToday = useUkToday();
    const today = useMemo(() => parseISO(ukToday), [ukToday]);

    // Booked days are struck through; past days and short gaps are only faded
    const booked = useMemo(() => dayKeys(bookedDates), [bookedDates]);
    const tooShort = useMemo(() => dayKeys(tooShortDates), [tooShortDates]);
    const isUnavailable = (day: Date) => {
        const key = dayKey(day);
        return booked.has(key) || tooShort.has(key);
    };
    // The calendar compares every day it draws with every date in this list, and
    // homes are often closed for a year or more. It also uses the list to stop a
    // stay at the nearest taken day, so the ends of each run are all it needs.
    const runEnds = useMemo(
        () => endsOfRuns([...(bookedDates ?? []), ...(tooShortDates ?? [])]),
        [bookedDates, tooShortDates]
    );
    // The same list each time, or the calendar jumps back to the first month
    // whenever the page around it updates
    const ranges = useMemo(() => [value], [value]);
    const renderDay = (day: Date) => {
        const key = dayKey(day);
        const isBooked = booked.has(key);
        const reason = isBooked ? "booked" : tooShort.has(key) ? "gap too short for the minimum stay" : null;
        return (
            <span className={isBooked ? "mc-booked" : undefined} aria-label={[format(day, "EEEE d MMMM"), reason].filter(Boolean).join(", ")}>
                {format(day, "d")}
            </span>
        );
    };
    return (
        <DateRange 
            rangeColors={["#0047ab"]}
            ranges={ranges}
            date={today}
            onChange={onChange}
            direction="vertical"
            showDateDisplay={false}
            minDate={today}
            weekStartsOn={1}
            disabledDates={runEnds}
            disabledDay={isUnavailable}
            dayContentRenderer={renderDay}
            ariaLabels={{
                monthPicker: 'Month',
                yearPicker: 'Year',
                prevButton: 'Previous month',
                nextButton: 'Next month',
            }}
        />
    )
}

export default Calendar;