'use client';

import { PuffLoader } from 'react-spinners';

interface LoaderProps {
    label?: string;
}

const Loader: React.FC<LoaderProps> = ({ label = 'Loading...' }) => {
    return (
        <div className='min-h-[56vh] flex flex-col justify-center items-center gap-4'>
            <PuffLoader 
                size={80}
                color={'#0047ab'}
            />
            <p className='text-sm font-medium text-slate-600' role='status'>{label}</p>
        </div>
    )
}

export default Loader;