'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';

const Logo = () => {
    const router = useRouter();

    return (
        <button
            type="button"
            onClick={() => router.push('/')}
            className="inline-flex items-center"
            aria-label="Go to homepage"
        >
            <Image
                alt="Maidenhead Central Logo"
                className="h-9 w-auto object-contain sm:h-10 md:h-12"
                height="200"
                width="640"
                src="/images/logo.png"
                priority
            />
        </button>
    );
}

export default Logo;