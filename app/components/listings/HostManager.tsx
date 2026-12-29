'use client';

import axios from "axios";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import { CldUploadWidget, CloudinaryUploadWidgetResults } from "next-cloudinary";
import { TbPhotoPlus } from "react-icons/tb";

import Avatar from "../Avatar";
import { useUnsavedChangesWarning } from "@/app/hooks/useUnsavedChangesWarning";
import { DEFAULT_HOST_BIO } from "@/app/libs/host";

// The upload widget throws without a Cloudinary cloud name (e.g. in tests)
const UPLOADS_CONFIGURED = Boolean(
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME && process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET
);

interface HostManagerProps {
    listingId: string;
    hostName: string | null;
    hostImage: string | null;
    hostBio: string | null;
    accountName: string | null;
}

// Who guests see under "Hosted by" on the listing page
const HostManager: React.FC<HostManagerProps> = ({ listingId, hostName, hostImage, hostBio, accountName }) => {
    const router = useRouter();
    const [name, setName] = useState(hostName ?? '');
    const [image, setImage] = useState(hostImage ?? '');
    const [bio, setBio] = useState(hostBio ?? '');
    const [allHomes, setAllHomes] = useState(true);
    const [saved, setSaved] = useState({ name: hostName ?? '', image: hostImage ?? '', bio: hostBio ?? '' });
    const [saving, setSaving] = useState(false);

    const dirty = name !== saved.name || image !== saved.image || bio !== saved.bio;
    useUnsavedChangesWarning(dirty && !saving);

    const onUpload = (result: CloudinaryUploadWidgetResults) => {
        if (result.info && typeof result.info !== 'string' && result.info.secure_url) setImage(result.info.secure_url);
    };

    const save = async () => {
        if (saving) return;
        setSaving(true);
        try {
            await axios.patch(`/api/listings/${listingId}`, { hostName: name, hostImage: image, hostBio: bio, hostForAllHomes: allHomes });
            setSaved({ name: name.trim(), image, bio: bio.trim() });
            setName(name.trim());
            setBio(bio.trim());
            toast.success(allHomes ? 'Host saved for all homes' : 'Host saved');
            router.refresh();
        } catch (error) {
            const message = axios.isAxiosError(error) ? error.response?.data?.error : null;
            toast.error(message || "Couldn't save the host. Try again.");
        } finally {
            setSaving(false);
        }
    };

    const field = "w-full rounded-xl border border-field p-3 outline-none transition focus:border-primary disabled:opacity-70";

    return (
        <div className="mt-5 flex flex-col gap-5">
            {/* What guests will see */}
            <div className="flex items-center gap-4 rounded-2xl border border-line p-5">
                <Avatar large src={image || null} name={name || accountName} />
                <div>
                    <p className="font-bold text-ink">Hosted by {name.trim() || accountName}</p>
                    <p className="text-sm text-slate-600">{bio.trim() || DEFAULT_HOST_BIO}</p>
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
                {UPLOADS_CONFIGURED && (
                    <CldUploadWidget onSuccess={onUpload} options={{ maxFiles: 1, sources: ['local', 'camera'], cropping: true, croppingAspectRatio: 1 }}>
                        {({ open }) => (
                            <button type="button" onClick={() => open?.()} disabled={saving}
                                className="press inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold text-ink transition hover:bg-band">
                                <TbPhotoPlus size={18} aria-hidden="true" />
                                {image ? 'Change photo' : 'Add a photo'}
                            </button>
                        )}
                    </CldUploadWidget>
                )}
                {image && (
                    <button type="button" onClick={() => setImage('')} disabled={saving}
                        className="min-h-[44px] rounded-xl px-3 text-sm font-semibold text-slate-600 hover:bg-band hover:text-ink">
                        Remove photo
                    </button>
                )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                <div>
                    <label htmlFor="hostName" className="mb-1.5 block text-sm font-semibold text-ink">Host name</label>
                    <input id="hostName" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} disabled={saving}
                        placeholder={accountName ?? ''} className={field} />
                    <p className="mt-1.5 text-sm text-slate-600">Leave empty to use the account&apos;s name.</p>
                </div>
                <div>
                    <label htmlFor="hostBio" className="mb-1.5 block text-sm font-semibold text-ink">A line about the host</label>
                    <input id="hostBio" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={200} disabled={saving}
                        placeholder={DEFAULT_HOST_BIO} className={field} />
                    <p className="mt-1.5 text-sm text-slate-600">Optional. Leave empty for the line shown in grey.</p>
                </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <label className="flex min-h-[44px] items-center gap-3 text-sm font-semibold text-ink">
                    <input type="checkbox" checked={allHomes} onChange={(e) => setAllHomes(e.target.checked)} className="h-5 w-5 accent-primary" />
                    Use the same host for all homes
                </label>
                <button type="button" onClick={save} disabled={!dirty || saving}
                    className="press min-h-[48px] rounded-xl bg-primary px-6 font-bold text-white transition hover:bg-primary-deep disabled:cursor-not-allowed disabled:opacity-50">
                    {saving ? 'Saving…' : 'Save host'}
                </button>
            </div>
        </div>
    );
};

export default HostManager;
