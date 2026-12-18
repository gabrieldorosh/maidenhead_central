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
import { IoHome, IoHomeOutline, IoStarOutline, IoTrashOutline, IoReorderTwoOutline } from "react-icons/io5";
import {
    DndContext, DragEndEvent, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface PhotoManagerProps {
    listingId: string;
    imageSrc: string;
    images: string[];
    slideshowImages: string[];
}

// Photos for the listing page gallery. The first one is the cover, used on
// cards and at the top of the gallery. Changes save straight away.
const PhotoManager: React.FC<PhotoManagerProps> = ({ listingId, imageSrc, images, slideshowImages }) => {
    const router = useRouter();
    const [photos, setPhotos] = useState<string[]>(() => Array.from(new Set([imageSrc, ...images])));
    // Photos shown in the homepage slideshow; new photos start off it
    const [onHomepage, setOnHomepage] = useState<string[]>(slideshowImages);
    const [saving, setSaving] = useState(false);

    const save = async (next: string[], done: string, nextHomepage = onHomepage) => {
        if (next.length === 0) {
            toast.error('Keep at least one photo: it is the cover on the website.');
            return;
        }
        const previous = photos;
        const previousHomepage = onHomepage;
        const homepage = nextHomepage.filter((src) => next.includes(src));
        setPhotos(next);
        setOnHomepage(homepage);
        setSaving(true);
        try {
            await axios.patch(`/api/listings/${listingId}`, { imageSrc: next[0], images: next.slice(1), slideshowImages: homepage });
            toast.success(done);
            router.refresh();
        } catch (error) {
            setPhotos(previous);
            setOnHomepage(previousHomepage);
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
        if (from === to) return;
        save(arrayMove(photos, from, to), to === 0 ? 'Cover photo changed' : 'Photo moved');
    };

    // Drag with a mouse, a finger (press and hold) or the keyboard (space, arrows, space)
    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
        useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
    );
    const onDragEnd = ({ active, over }: DragEndEvent) => {
        if (!over || active.id === over.id) return;
        move(photos.indexOf(String(active.id)), photos.indexOf(String(over.id)));
    };

    return (
        <div className="rounded-2xl border border-line bg-white p-5 md:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h2 className="text-xl font-bold text-ink">Photos</h2>
                    <p className="mt-1 text-sm text-slate-600">
                        Drag photos to change the order. The first one is the cover. Add 5 to 10 bright, wide photos: living room, kitchen, each bedroom, bathroom and outside.
                        Tap the house on a photo to show it in the homepage slideshow ({onHomepage.length} chosen).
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

            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                <SortableContext items={photos} strategy={rectSortingStrategy}>
                    <ul className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6" aria-label="Photos, in order">
                        {photos.map((src, i) => (
                            <PhotoTile
                                key={src}
                                src={src}
                                index={i}
                                disabled={saving}
                                canRemove={photos.length > 1}
                                onHomepage={onHomepage.includes(src)}
                                onToggleHomepage={() => {
                                    const shown = onHomepage.includes(src);
                                    save(photos, shown ? 'Removed from the homepage slideshow' : 'Added to the homepage slideshow',
                                        shown ? onHomepage.filter((p) => p !== src) : [...onHomepage, src]);
                                }}
                                onMakeCover={() => move(i, 0)}
                                onRemove={() => save(photos.filter((_, j) => j !== i), 'Photo removed')}
                            />
                        ))}
                    </ul>
                </SortableContext>
            </DndContext>
        </div>
    );
};

interface PhotoTileProps {
    src: string;
    index: number;
    disabled: boolean;
    canRemove: boolean;
    onHomepage: boolean;
    onToggleHomepage: () => void;
    onMakeCover: () => void;
    onRemove: () => void;
}

const iconButton = "flex h-8 w-8 items-center justify-center rounded-lg bg-white/95 text-ink shadow hover:bg-white disabled:opacity-50";

const PhotoTile: React.FC<PhotoTileProps> = ({ src, index, disabled, canRemove, onHomepage, onToggleHomepage, onMakeCover, onRemove }) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: src, disabled });
    const isCover = index === 0;

    return (
        <li
            ref={setNodeRef}
            style={{ transform: CSS.Transform.toString(transform), transition }}
            className={`relative aspect-square overflow-hidden rounded-lg bg-band ${isDragging ? 'z-10 opacity-80 shadow-lg ring-2 ring-primary' : ''}`}
            data-testid="photo-tile"
        >
            {/* The whole photo is the drag handle */}
            <button
                type="button"
                className="absolute inset-0 cursor-grab touch-manipulation active:cursor-grabbing"
                aria-label={`Photo ${index + 1}${isCover ? ', cover' : ''}. Press space to pick up and move with the arrow keys.`}
                {...attributes}
                {...listeners}
            >
                <Image src={src} alt="" fill sizes="(max-width: 640px) 33vw, (max-width: 1280px) 20vw, 160px" className="pointer-events-none object-cover" />
                <IoReorderTwoOutline className="absolute bottom-1.5 left-1.5 rounded bg-white/90 p-0.5 text-ink" size={20} aria-hidden="true" />
            </button>
            {isCover && (
                <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-md bg-primary px-1.5 py-0.5 text-xs font-bold text-white">Cover</span>
            )}
            <div className="absolute right-1.5 top-1.5 flex gap-1">
                <button
                    type="button" disabled={disabled} onClick={onToggleHomepage}
                    className={onHomepage ? `${iconButton} !bg-primary !text-white` : iconButton}
                    aria-pressed={onHomepage}
                    aria-label={`Show photo ${index + 1} in the homepage slideshow`}
                    title={onHomepage ? 'In the homepage slideshow' : 'Show in the homepage slideshow'}
                >
                    {onHomepage ? <IoHome size={15} aria-hidden="true" /> : <IoHomeOutline size={15} aria-hidden="true" />}
                </button>
                {!isCover && (
                    <button type="button" disabled={disabled} onClick={onMakeCover} className={iconButton} aria-label={`Make photo ${index + 1} the cover`} title="Make cover">
                        <IoStarOutline size={16} aria-hidden="true" />
                    </button>
                )}
                <button type="button" disabled={disabled || !canRemove} onClick={onRemove} className={`${iconButton} text-red-700`} aria-label={`Remove photo ${index + 1}`} title="Remove">
                    <IoTrashOutline size={16} aria-hidden="true" />
                </button>
            </div>
        </li>
    );
};

export default PhotoManager;
