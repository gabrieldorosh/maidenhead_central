'use client';

import axios from 'axios';
import Link from 'next/link';
import { useState } from 'react';

export interface HomePlan {
    key: string;
    id: string;
    name: string;
    path: string;
    // file: an edited photo still to upload; was: the photo's address today
    photos: { was: string; file?: string; slideshow: boolean }[];
}

const SAVED = 'new-photos-uploaded';
const readUploaded = (): Record<string, string> => {
    try { return JSON.parse(localStorage.getItem(SAVED) || '{}'); } catch { return {}; }
};

const upload = async (file: string): Promise<string> => {
    const photo = await fetch(`/api/new-photos?file=${encodeURIComponent(file)}`);
    if (!photo.ok) throw new Error(`Couldn't fetch the photo ${file}.`);
    const form = new FormData();
    form.append('upload_preset', process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET ?? '');
    form.append('file', await photo.blob(), file.replace('/', '-'));
    const response = await fetch(`https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/image/upload`, { method: 'POST', body: form });
    const result = await response.json();
    if (!result.secure_url) throw new Error(result.error?.message || `Couldn't upload the photo ${file}.`);
    return result.secure_url;
};

// Uploads the edited photos, then saves the new order. Nothing on the listings
// changes until every photo is up. Tapping again carries on where it stopped.
const NewPhotos: React.FC<{ homes: HomePlan[] }> = ({ homes }) => {
    const [state, setState] = useState<'ready' | 'working' | 'done'>('ready');
    const [progress, setProgress] = useState('');
    const [error, setError] = useState('');

    const run = async () => {
        setState('working');
        setError('');
        try {
            const uploaded = readUploaded();
            const files = homes.flatMap((home) => home.photos.flatMap(({ file }) => file ?? []));
            const waiting = files.filter((file) => !uploaded[file]);
            const showProgress = () => setProgress(`Uploading photos: ${files.filter((file) => uploaded[file]).length} of ${files.length}`);
            showProgress();
            const worker = async () => {
                for (let file = waiting.shift(); file; file = waiting.shift()) {
                    uploaded[file] = await upload(file);
                    try { localStorage.setItem(SAVED, JSON.stringify(uploaded)); } catch { /* private browsing */ }
                    showProgress();
                }
            };
            await Promise.all([worker(), worker(), worker()]);

            for (const home of homes) {
                setProgress(`Saving ${home.name}`);
                const list = home.photos.map(({ was, file }) => (file ? uploaded[file] : was));
                await axios.patch(`/api/listings/${home.id}`, {
                    imageSrc: list[0],
                    images: list.slice(1),
                    slideshowImages: list.filter((_, i) => home.photos[i].slideshow),
                });
            }
            setState('done');
        } catch (e) {
            const message = axios.isAxiosError(e) ? e.response?.data?.error : e instanceof Error ? e.message : '';
            setError(message || 'Something went wrong.');
            setState('ready');
        }
    };

    if (state === 'done') {
        return (
            <div role="status">
                <p className="font-semibold text-ink">Done. The new photos are live.</p>
                <ul className="mt-3 space-y-1">
                    {homes.map(({ name, path }) => (
                        <li key={path}><Link href={path} className="inline-flex min-h-[44px] items-center font-semibold text-primary underline underline-offset-2">See {name}</Link></li>
                    ))}
                </ul>
            </div>
        );
    }

    return (
        <>
            <button
                type="button"
                onClick={run}
                disabled={state === 'working'}
                className="press min-h-[48px] rounded-xl bg-primary px-6 font-bold text-white transition hover:bg-primary-deep disabled:opacity-60"
            >
                {state === 'working' ? 'Working…' : 'Use the new photos'}
            </button>
            <p role="status" className="mt-3 text-slate-600">{state === 'working' && `${progress}. Keep this page open.`}</p>
            {error && <p role="alert" className="mt-3 font-semibold text-red-700">{error} Tap the button to carry on where it stopped.</p>}
        </>
    );
};

export default NewPhotos;
