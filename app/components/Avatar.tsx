'use client';

import Image from 'next/image';

interface AvatarProps {
    src?: string | null | undefined;
    name?: string | null;
    large?: boolean;
}

// Profile photo, or the person's initial on brand blue when there is none
const Avatar: React.FC<AvatarProps> = ({
    src,
    name,
    large,
}) => {
    const size = large ? 48 : 30;
    if (src) {
        return (
            <Image
                className="shrink-0 rounded-full object-cover"
                style={{ width: size, height: size }}
                height={size}
                width={size}
                alt=""
                src={src}
            />
        );
    }
    const initial = name?.trim().charAt(0).toUpperCase();
    return (
        <span
            aria-hidden="true"
            className={`grid shrink-0 place-items-center rounded-full bg-primary font-bold text-white ${large ? 'h-12 w-12 text-lg' : 'h-[30px] w-[30px] text-xs'}`}
        >
            {initial || (
                <svg viewBox="0 0 24 24" width={large ? 22 : 14} height={large ? 22 : 14} fill="currentColor"><path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 2c-4.4 0-8 2.2-8 5v1h16v-1c0-2.8-3.6-5-8-5Z" /></svg>
            )}
        </span>
    );
}

export default Avatar;
