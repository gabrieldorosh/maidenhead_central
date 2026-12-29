'use client';

import axios from "axios";
import Image from "next/image";
import { useLayoutEffect, useRef, useState } from "react";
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
    DndContext, DragEndEvent, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import { collapseRow } from "@/app/libs/collapseRow";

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

    // Drag with a mouse (anywhere on the photo), a finger (on the grip, which
    // doesn't scroll the page) or the keyboard (space, arrows, space). Touch
    // used to start from anywhere on the photo and fought the page scrolling.
    const sensors = useSensors(
        useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
        useSensor(TouchSensor, { activationConstraint: { distance: 4 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
    );
    // Where the photo was let go, so its tile can settle from there
    const droppedAt = useRef<{ x: number; y: number } | null>(null);
    const onDragEnd = ({ active, over }: DragEndEvent) => {
        const rect = active.rect.current.translated;
        droppedAt.current = rect && { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        if (!over || active.id === over.id) return;
        move(photos.indexOf(String(active.id)), photos.indexOf(String(over.id)));
    };

    return (
        <div className="rounded-2xl border border-line bg-white p-5 md:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h2 className="text-xl font-bold text-ink">Photos</h2>
                    <p className="mt-1 text-sm text-slate-600">
                        Drag a photo by its grip to change the order, or tap the star to make it the cover. The first one is the cover. Add 5 to 10 bright, wide photos: living room, kitchen, each bedroom, bathroom and outside.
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
                            className="press inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white transition hover:bg-primary-deep disabled:opacity-60"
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
                    <ul className="mt-5 flex flex-col gap-2 md:grid md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6" aria-label="Photos, in order">
                        {photos.map((src, i) => (
                            <PhotoTile
                                key={src}
                                src={src}
                                index={i}
                                disabled={saving}
                                droppedAt={droppedAt}
                                canRemove={photos.length > 1}
                                onHomepage={onHomepage.includes(src)}
                                onToggleHomepage={() => {
                                    const shown = onHomepage.includes(src);
                                    save(photos, shown ? 'Removed from the homepage slideshow' : 'Added to the homepage slideshow',
                                        shown ? onHomepage.filter((p) => p !== src) : [...onHomepage, src]);
                                }}
                                onMakeCover={() => move(i, 0)}
                                onRemove={async (tile) => {
                                    // Nothing else can change while the row closes up
                                    setSaving(true);
                                    await collapseRow(tile);
                                    save(photos.filter((_, j) => j !== i), 'Photo removed');
                                }}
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
    droppedAt: React.RefObject<{ x: number; y: number } | null>;
    canRemove: boolean;
    onHomepage: boolean;
    onToggleHomepage: () => void;
    onMakeCover: () => void;
    onRemove: (tile: HTMLElement | null) => void;
}

const iconButton = "on-photo flex h-10 w-10 items-center justify-center rounded-lg bg-white/95 text-ink hover:bg-band disabled:opacity-50 md:h-8 md:w-8 md:shadow";

const LIFT = {
    scale: '1.04',
    rotate: '-1.2deg',
    boxShadow: '0 22px 34px -14px rgba(0, 40, 110, 0.45), 0 4px 10px rgba(0, 40, 110, 0.12)',
};

// On phones a row (photo, buttons, grip); from tablet up a square tile
const PhotoTile: React.FC<PhotoTileProps> = ({ src, index, disabled, droppedAt, canRemove, onHomepage, onToggleHomepage, onMakeCover, onRemove }) => {
    const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: src, disabled });
    const isCover = index === 0;

    // While held the tile is lifted: bigger, tilted, with a deeper shadow. Let
    // go, it settles into its place from wherever it was dropped.
    const tileRef = useRef<HTMLLIElement | null>(null);
    const wasDragging = useRef(false);
    useLayoutEffect(() => {
        const dropped = wasDragging.current && !isDragging;
        wasDragging.current = isDragging;
        const tile = tileRef.current;
        const from = droppedAt.current;
        if (!dropped || !tile || !from || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const rect = tile.getBoundingClientRect();
        const dx = from.x - (rect.left + rect.width / 2);
        const dy = from.y - (rect.top + rect.height / 2);
        tile.animate(
            [
                { translate: `${dx}px ${dy}px`, scale: LIFT.scale, rotate: LIFT.rotate, boxShadow: LIFT.boxShadow, zIndex: 10 },
                { translate: '0px 0px', scale: '1', rotate: '0deg', boxShadow: '0 0 0 rgba(0, 40, 110, 0)', zIndex: 10 },
            ],
            { duration: 250, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
        );
    }, [isDragging, droppedAt]);

    return (
        <li
            ref={(node) => { setNodeRef(node); tileRef.current = node; }}
            style={{
                transform: CSS.Transform.toString(transform),
                transition: isDragging ? 'scale 180ms, rotate 180ms, box-shadow 180ms' : transition,
                ...(isDragging ? LIFT : null),
            }}
            className={`relative flex items-center gap-3 rounded-xl border border-line bg-white p-2 md:block md:aspect-square md:overflow-hidden md:border-0 md:bg-band md:p-0 ${isDragging ? 'z-10 motion-reduce:![rotate:none] motion-reduce:![scale:none]' : ''}`}
            data-testid="photo-tile"
        >
            {/* With a mouse the whole photo can be dragged; touch scrolls the page as normal */}
            <div
                className="relative h-16 w-20 shrink-0 select-none overflow-hidden rounded-lg bg-band [-webkit-touch-callout:none] md:absolute md:inset-0 md:h-auto md:w-auto md:cursor-grab md:rounded-none md:active:cursor-grabbing"
                onMouseDown={listeners?.onMouseDown as React.MouseEventHandler<HTMLDivElement> | undefined}
            >
                <Image src={src} alt="" fill draggable={false} sizes="(max-width: 768px) 80px, (max-width: 1280px) 20vw, 160px" className="pointer-events-none object-cover" />
                {isCover && (
                    <span className="pointer-events-none absolute left-1 top-1 rounded-md bg-primary px-1.5 py-0.5 text-xs font-bold text-white md:bottom-2.5 md:left-auto md:right-1.5 md:top-auto">Cover</span>
                )}
            </div>
            <span className="flex-1 md:hidden" aria-hidden="true" />
            <div className="flex gap-1 md:absolute md:right-1.5 md:top-1.5 md:z-10">
                <button
                    type="button" disabled={disabled} onClick={onToggleHomepage}
                    className={onHomepage ? `${iconButton} !bg-primary !text-white` : iconButton}
                    aria-pressed={onHomepage}
                    aria-label={`Show photo ${index + 1} in the homepage slideshow`}
                    title={onHomepage ? 'In the homepage slideshow' : 'Show in the homepage slideshow'}
                >
                    {onHomepage ? <IoHome size={16} aria-hidden="true" /> : <IoHomeOutline size={16} aria-hidden="true" />}
                </button>
                <button
                    type="button" disabled={disabled || isCover} onClick={onMakeCover}
                    className={`${iconButton} ${isCover ? 'invisible md:hidden' : ''}`}
                    aria-label={`Make photo ${index + 1} the cover`} title="Make cover"
                >
                    <IoStarOutline size={17} aria-hidden="true" />
                </button>
                <button type="button" disabled={disabled || !canRemove} onClick={() => onRemove(tileRef.current)} className={`${iconButton} text-red-700`} aria-label={`Remove photo ${index + 1}`} title="Remove">
                    <IoTrashOutline size={17} aria-hidden="true" />
                </button>
            </div>
            {/* The grip: drags straight away with a finger because it doesn't scroll the page */}
            <button
                ref={setActivatorNodeRef}
                type="button"
                className="on-photo flex h-11 w-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-slate-600 hover:bg-band active:cursor-grabbing md:absolute md:bottom-1.5 md:left-1.5 md:z-10 md:h-9 md:w-9 md:bg-white/95 md:text-ink md:shadow"
                aria-label={`Move photo ${index + 1}${isCover ? ', cover' : ''}. Press space to pick up and move with the arrow keys.`}
                {...attributes}
                {...listeners}
            >
                <IoReorderTwoOutline size={22} aria-hidden="true" />
            </button>
        </li>
    );
};

export default PhotoManager;
