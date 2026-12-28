'use client';

import React, { useMemo } from "react";
import { format, parseISO } from "date-fns";
import { DateRange, Range, RangeKeyDict } from "react-date-range";

import useUkToday from "@/app/hooks/useUkToday";

import 'react-date-range/dist/styles.css'; 
import 'react-date-range/dist/theme/default.css';

interface CalendarProps {
    value: Range;  
    onChange: (value: RangeKeyDict) => void;
    bookedDates?: Date[];
    tooShortDates?: Date[]; // free, but in a gap shorter than the minimum stay
}

const dayKeys = (days: Date[] = []) => new Set(days.map((day) => format(day, "yyyy-MM-dd")));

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
    const disabledDates = useMemo(
        () => [...(bookedDates ?? []), ...(tooShortDates ?? [])],
        [bookedDates, tooShortDates]
    );
    const renderDay = (day: Date) => {
        const key = format(day, "yyyy-MM-dd");
        const isBooked = booked.has(key);
        const reason = isBooked ? "booked" : tooShort.has(key) ? "gap too short for the minimum stay" : null;
        return (
            <span className={isBooked ? "mc-booked" : undefined} aria-label={reason ? `${format(day, "d MMMM")}, ${reason}` : undefined}>
                {format(day, "d")}
            </span>
        );
    };
    return (
        <DateRange 
            rangeColors={["#0047ab"]}
            ranges={[value]}
            date={today}
            onChange={onChange}
            direction="vertical"
            showDateDisplay={false}
            minDate={today}
            weekStartsOn={1}
            disabledDates={disabledDates}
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