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
    disabledDates?: Date[];
}

const Calendar: React.FC<CalendarProps> = ({
    value,
    onChange,
    disabledDates,
}) => {
    const ukToday = useUkToday();
    const today = useMemo(() => parseISO(ukToday), [ukToday]);

    // Booked days are struck through; past days are only faded
    const booked = useMemo(
        () => new Set((disabledDates ?? []).map((d) => format(d, "yyyy-MM-dd"))),
        [disabledDates]
    );
    const renderDay = (day: Date) => {
        const isBooked = booked.has(format(day, "yyyy-MM-dd"));
        return (
            <span className={isBooked ? "mc-booked" : undefined} aria-label={isBooked ? `${format(day, "d MMMM")}, booked` : undefined}>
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