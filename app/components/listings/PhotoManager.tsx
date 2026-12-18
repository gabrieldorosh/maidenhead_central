'use client';

import axios from "axios";
import Image from "next/image";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import { CldUploadWidget, CloudinaryUploadWidgetResults } from "next-cloudinary";

// The upload widget throws without a Cloudinary cloud name (e.g. in tests).
const UPLOADS_CONFIGURED = Boolean(
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME && process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET
);
import { TbPhotoPlus } from "react-icons/tb";

interface PhotoManagerProps {
    listingId: string;
    imageSrc: string;
    images: string[];
}

// Photos for the listing page gallery. The first one is the cover, used on
// cards and at the top of the gallery. Changes save straight away.
const PhotoManager: React.FC<PhotoManagerProps> = ({ listingId, imageSrc, images }) => {
    const router = useRouter();
    const [photos, setPhotos] = useState<string[]>([imageSrc, ...images.filter((src) => src !== imageSrc)]);
    const [saving, setSaving] = useState(false);

    const save = async (next: string[], done: string) => {
        if (next.length === 0) {
            toast.error('Keep at least one photo: it is the cover on the website.');
            return;
        }
        const previous = photos;
        setPhotos(next);
        setSaving(true);
        try {
            await axios.patch(`/api/listings/${listingId}`, { imageSrc: next[0], images: next.slice(1) });
            toast.success(done);
            router.refresh();
        } catch (error) {
            setPhotos(previous);
            const message = axios.isAxiosError(error) ? error.response?.data?.error : null;
            toast.error(message || "Couldn't save the photos. Try again.");
        } finally {
            setSaving(false);
        }
    };

    // The widget reports each file separately; collect them and save once it closes
    const uploadedRef = useRef<string[]>([]);
    const onUpload = (result: CloudinaryUploadWidgetResults) => {
        if (result.info && typeof result.info !== 'string' && result.info.secure_url) {
            uploadedRef.current.push(result.info.secure_url);
        }
    };
    const onClose = () => {
        const uploaded = uploadedRef.current;
        uploadedRef.current = [];
        if (uploaded.length) {
            save([...photos, ...uploaded], uploaded.length === 1 ? 'Photo added' : `${uploaded.length} photos added`);
        }
    };

    const move = (from: number, to: number) => {
        const next = [...photos];
        const [item] = next.splice(from, 1);
        next.splice(to, 0, item);
        save(next, to === 0 ? 'Cover photo changed' : 'Photo moved');
    };

    const smallButton = "min-h-[40px] rounded-lg bg-white/95 px-3 text-sm font-semibold text-ink shadow hover:bg-white disabled:opacity-50";

    return (
        <div className="rounded-2xl border border-line bg-white p-5 md:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h2 className="text-xl font-bold text-ink">Photos</h2>
                    <p className="mt-1 text-sm text-slate-600">
                        The first photo is the cover. Add 5 to 10 bright, wide photos: living room, kitchen, each bedroom, bathroom and outside.
                    </p>
                </div>
                {!UPLOADS_CONFIGURED ? (
                    <p className="text-sm text-slate-600">Photo uploads aren&apos;t set up on this site yet.</p>
                ) : (
                <CldUploadWidget onSuccess={onUpload} onClose={onClose} options={{ multiple: true, maxFiles: 20, sources: ['local', 'camera'] }}>
                    {({ open }) => (
                        <button
                            type="button"
                            onClick={() => open?.()}
                            disabled={saving}
                            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white transition hover:bg-primary-deep disabled:opacity-60"
                        >
                            <TbPhotoPlus size={18} aria-hidden="true" />
                            Add photos
                        </button>
                    )}
                </CldUploadWidget>
                )}
            </div>

            <ul className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
                {photos.map((src, i) => (
                    <li key={src + i} className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-band">
                        <Image src={src} alt={`Photo ${i + 1}`} fill sizes="(max-width: 768px) 50vw, 25vw" className="object-cover" />
                        {i === 0 && (
                            <span className="absolute left-2 top-2 rounded-md bg-primary px-2 py-0.5 text-xs font-bold text-white">Cover</span>
                        )}
                        <div className="absolute inset-x-2 bottom-2 flex flex-wrap gap-1.5">
                            {i > 0 && (
                                <button type="button" disabled={saving} onClick={() => move(i, 0)} className={smallButton}>
                                    Make cover
                                </button>
                            )}
                            {i > 0 && (
                                <button type="button" disabled={saving} onClick={() => move(i, i - 1)} className={smallButton} aria-label={`Move photo ${i + 1} earlier`}>
                                    ←
                                </button>
                            )}
                            <button type="button" disabled={saving || photos.length === 1} onClick={() => save(photos.filter((_, j) => j !== i), 'Photo removed')} className={`${smallButton} text-red-700`}>
                                Remove
                            </button>
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    );
};

export default PhotoManager;
