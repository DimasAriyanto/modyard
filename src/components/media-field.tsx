'use client';

import { useState } from 'react';
import { ImageIcon, ImageOff, Images, Loader2, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MediaPicker } from '@/components/media-picker';
import { useCan } from '@/contexts/auth-context';
import { mediaAddress } from '@/contracts/media';
import type { TImageCredit } from '@/contracts/stock-photo';
import { uploadImage } from '@/features/upload/apis/upload.api';
import { toastUploadError } from '@/libs/toast';
import { cn } from '@/libs/utils';

interface MediaFieldProps {
	label: string;
	/** What the picture is for, shown under the label */
	description?: string;
	/** The address of the picture, empty for none */
	value: string;
	/** A photo from the stock service comes with its credit, which has to be kept with the address and shown to visitors; any other picture comes without */
	onChange: (url: string, credit?: TImageCredit) => void;
	disabled?: boolean;
	/** Where an uploaded file counts as coming from, which decides its library folder */
	folder?: 'uploads' | 'products' | 'settings' | 'avatars';
	/** A smaller picture, for forms that are narrow or crowded */
	compact?: boolean;
	/** Also offers free stock photos, for pictures that are part of a page */
	stock?: boolean;
}

/** What a person recognises the picture by: the name of the file, and the site it lives on when it is not this one */
function nameOf(address: string): string {
	try {
		const url = new URL(address, 'http://this.site');
		const name = decodeURIComponent(url.pathname.split('/').filter(Boolean).pop() ?? '');

		return url.host === 'this.site' ? name : `${url.host}${name ? `: ${name}` : ''}`;
	} catch {
		return address;
	}
}

/** The picture, or a note that it cannot be loaded, since a broken image says nothing about why */
function Preview({ value, label, compact }: { value: string; label: string; compact?: boolean }) {
	const [failed, setFailed] = useState(false);

	return (
		<div
			title={failed ? 'This image could not be loaded' : undefined}
			className={cn('bg-muted/40 flex shrink-0 flex-col items-center justify-center overflow-hidden rounded-md border', compact ? 'size-10' : 'size-16')}
		>
			{!value ? (
				<ImageIcon className="text-muted-foreground size-5" />
			) : failed ? (
				<>
					<ImageOff className="text-muted-foreground size-5" />
					{!compact && <span className="text-muted-foreground mt-0.5 px-1 text-center text-[10px] leading-tight">Not loaded</span>}
				</>
			) : (
				// The picture may live on any host, which next/image would have to know beforehand
				// eslint-disable-next-line @next/next/no-img-element
				<img src={value} alt={label} className="size-full object-contain" onError={() => setFailed(true)} />
			)}
		</div>
	);
}

/**
 * One picture, chosen from the media library or uploaded. The library has its own search, folders and upload, so a
 * person who may only look at it gets an Upload button here. An address is never typed: what is kept is the address of a file of the library,
 * which stays right when the file moves to another storage.
 */
export function MediaField({ label, description, value, onChange, disabled, folder = 'uploads', compact, stock }: MediaFieldProps) {
	const [busy, setBusy] = useState(false);
	const hasLibrary = useCan('menu.media.view');
	const canManageLibrary = useCan('menu.media.manage');

	const upload = async (file: File | undefined) => {
		if (!file) return;

		setBusy(true);
		try {
			const { data } = await uploadImage({ file, folder });
			onChange(data.address);
		} catch (error) {
			toastUploadError(error, 'image');
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="grid content-start gap-2">
			<p className="text-sm font-medium">{label}</p>
			{description && <p className="text-muted-foreground text-sm">{description}</p>}
			<div className={cn('flex items-center gap-3', !compact && 'rounded-md border p-3')}>
				{/* A new key starts a new try when the address changes */}
				<Preview key={value} value={value} label={label} compact={compact} />
				<div className="grid min-w-0 gap-2">
					{value && !compact && <p className="text-muted-foreground truncate text-xs">{nameOf(value)}</p>}
					{!disabled && (
						<div className="flex min-w-0 flex-wrap gap-2">
							{hasLibrary && (
								<MediaPicker
									images
									title="Choose image"
									onPick={([asset]) => onChange(mediaAddress(asset))}
									onPickStock={stock ? (photo) => onChange(photo.url, { name: photo.author_name, url: photo.author_url }) : undefined}
								>
									<Button type="button" variant="outline" size="sm">
										<Images />
										{value ? 'Change image' : 'Choose image'}
									</Button>
								</MediaPicker>
							)}
							{!canManageLibrary && (
								<Button type="button" variant="outline" size="sm" asChild disabled={busy}>
									<label className="cursor-pointer">
										{busy ? <Loader2 className="animate-spin" /> : <Upload />}
										Upload
										<input type="file" accept="image/*" aria-label={`Upload ${label.toLowerCase()}`} className="sr-only" disabled={busy} onChange={(event) => upload(event.target.files?.[0])} />
									</label>
								</Button>
							)}
							{value && (
								<Button type="button" variant="ghost" size="sm" onClick={() => onChange('')}>
									<X />
									Remove
								</Button>
							)}
						</div>
					)}
				</div>
			</div>
		</div>
	);
}
