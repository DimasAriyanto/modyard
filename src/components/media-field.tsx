'use client';

import { useId, useState } from 'react';
import { ImageIcon, Images, Loader2, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MediaPicker } from '@/components/media-picker';
import { useCan } from '@/contexts/auth-context';
import { mediaAddress } from '@/contracts/media';
import { uploadImage } from '@/features/upload/apis/upload.api';
import { toastUploadError } from '@/libs/toast';
import { cn } from '@/libs/utils';

interface MediaFieldProps {
	label: string;
	/** What the picture is for, shown under the label */
	description?: string;
	/** The address of the picture, empty for none */
	value: string;
	onChange: (url: string) => void;
	disabled?: boolean;
	/** Where an uploaded file counts as coming from, which decides its library folder */
	folder?: 'uploads' | 'products' | 'settings' | 'avatars';
	/** Also lets the address be typed, for a picture that lives somewhere else */
	typeable?: boolean;
	/** A smaller picture, for forms that are narrow or crowded */
	compact?: boolean;
}

/**
 * One picture: uploaded, chosen from the media library, or typed. An upload is recorded in the library whichever
 * way it was sent, so the file can be found and reused later.
 */
export function MediaField({ label, description, value, onChange, disabled, folder = 'uploads', typeable, compact }: MediaFieldProps) {
	const id = useId();
	const [busy, setBusy] = useState(false);
	const hasLibrary = useCan('menu.media.view');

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
			{typeable ? <Label htmlFor={id}>{label}</Label> : <p className="text-sm font-medium">{label}</p>}
			{description && <p className="text-muted-foreground text-sm">{description}</p>}
			{typeable && <Input id={id} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} />}
			<div className={cn('flex items-center gap-3', !compact && 'rounded-md border p-3')}>
				<div className={cn('bg-muted/40 flex shrink-0 items-center justify-center overflow-hidden rounded-md border', compact ? 'size-10' : 'size-16')}>
					{value ? (
						// The picture may live on any host, which next/image would have to know beforehand
						// eslint-disable-next-line @next/next/no-img-element
						<img src={value} alt={label} className="size-full object-contain" />
					) : (
						<ImageIcon className="text-muted-foreground size-5" />
					)}
				</div>
				{!disabled && (
					<div className="flex min-w-0 flex-wrap gap-2">
						{hasLibrary && (
							<MediaPicker images onPick={([asset]) => onChange(mediaAddress(asset))}>
								<Button type="button" variant="outline" size="sm">
									<Images />
									Library
								</Button>
							</MediaPicker>
						)}
						<Button type="button" variant="outline" size="sm" asChild disabled={busy}>
							<label className="cursor-pointer">
								{busy ? <Loader2 className="animate-spin" /> : <Upload />}
								Upload
								<input type="file" accept="image/*" aria-label={`Upload ${label.toLowerCase()}`} className="sr-only" disabled={busy} onChange={(event) => upload(event.target.files?.[0])} />
							</label>
						</Button>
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
	);
}
