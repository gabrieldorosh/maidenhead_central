'use client';

import Select from 'react-select';
import useCountries from '@/app/hooks/useCountries';

export type CountrySelectValue = {
    flag: string;
    label: string;
    latlng: number[];
    region: string;
    value: string;
}

interface CountrySelectProps {
    value?: CountrySelectValue;
    onChange: (value: CountrySelectValue) => void;
}

const CountrySelect: React.FC<CountrySelectProps> = ({
    value,
    onChange,
}) => {
    const { getAll } = useCountries();
    return (
       <div>
            <Select 
                placeholder="Select a country"
                isClearable
                options={getAll()}
                value={value}
                onChange={(value) => onChange(value as CountrySelectValue)}
                formatOptionLabel={(option: CountrySelectValue) => (
                    <div className='flex flex-row items-center gap-3'>
                        <div>{option.flag}</div>
                        <div>
                            {option.label},
                            <span className='text-neutral-500 ml-1'>
                                {option.region}
                            </span>
                        </div>
                    </div>
                )}
                classNames={{
                    control: () => 'rounded-xl border-[#d2c7b6] bg-white/90 px-1 py-1.5 shadow-none',
                    input: () => 'text-base text-slate-800',
                    option: () => 'text-base text-slate-700',
                    menu: () => 'rounded-xl border border-[#d7cbba] overflow-hidden',
                    singleValue: () => 'text-slate-800',
                }}
                theme={(theme) => ({
                    ...theme,
                    borderRadius: 12,
                    colors: {
                        ...theme.colors,
                        primary: '#1f5a66',
                        primary25: '#ecdfcb',
                    },
                })}
            />
       </div>
    )
}

export default CountrySelect;