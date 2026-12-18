'use client';

import React, { useCallback } from "react";
import { CldUploadWidget } from "next-cloudinary";
import Image from "next/image";
import { TbPhotoPlus } from "react-icons/tb";
import { CloudinaryUploadWidgetResults } from "next-cloudinary";

declare global {
    let cloudinary: unknown;
}

interface ImageUploadProps {
    onChange: (value: string) => void;
    value: string;
}

const ImageUpload: React.FC<ImageUploadProps> = ({
    onChange,
    value,
}) => {
    const handleUpload = useCallback((result: CloudinaryUploadWidgetResults) => {
        if (result.info && typeof result.info !== 'string' && result.info.secure_url) {
            const url = result.info.secure_url;
            onChange(url);
        }
    }, [onChange]);

    return (
        <CldUploadWidget 
            onSuccess={handleUpload}
            options={{
                maxFiles: 1,
            }}
        >
            {({ open }) => {
                return (
                    <button
                        type="button"
                        onClick={() => open?.()}
                        className="relative flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl border-2 border-dashed border-line bg-band text-primary transition hover:border-primary"
                    >
                        <TbPhotoPlus size={44} aria-hidden />
                        <span className="text-lg font-bold">{value ? 'Change photo' : 'Add a cover photo'}</span>
                        <span className="text-sm text-neutral-600">You can add more photos later.</span>
                        {value && (
                            <div className="absolute inset-0 h-full w-full">
                                <Image
                                    alt="Cover photo"
                                    fill
                                    style={{ objectFit: 'cover' }}
                                    src={value}
                                />
                            </div>
                        )}
                    </button>
                )
            }}
        </CldUploadWidget>
    );
}

export default ImageUpload;