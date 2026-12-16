'use client';

import React from "react";
import { DateRange, Range, RangeKeyDict } from "react-date-range";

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
    return (
        <DateRange 
            rangeColors={["#89b2bb"]}
            ranges={[value]}
            date={new Date()}
            onChange={onChange}
            direction="vertical"
            showDateDisplay={false}
            minDate={new Date()}
            disabledDates={disabledDates}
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