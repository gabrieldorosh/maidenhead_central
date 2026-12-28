'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';

const Map = dynamic(() => import('../Map'), { ssr: false });

// The map is far down the page and most of its weight is map code, so it's
// fetched a little before someone scrolls to it. The space is kept for it.
const AreaMap: React.FC<{ center: number[]; zoom: number; radius: number }> = (props) => {
    const box = useRef<HTMLDivElement>(null);
    const [near, setNear] = useState(false);

    useEffect(() => {
        const observer = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) return;
            setNear(true);
            observer.disconnect();
        }, { rootMargin: '800px' });
        if (box.current) observer.observe(box.current);
        return () => observer.disconnect();
    }, []);

    return <div ref={box} className="h-[35vh] bg-band">{near && <Map {...props} />}</div>;
};

export default AreaMap;
