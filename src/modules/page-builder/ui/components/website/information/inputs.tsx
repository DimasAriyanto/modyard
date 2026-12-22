'use client';

import { useId, useState } from 'react';
import { ImageIcon, Images, Loader2, Upload, X, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { uploadImage } from '@/features/upload/apis/upload.api';
import { toastUploadError } from '@/libs/toast';
import { cn } from '@/libs/utils';
import { MediaPicker } from '@/components/media-picker';
import { useCan } from '@/modules/page-builder/ui/hooks/use-content';

type TTextProps = {
	label: string;
	value: string;
	onChange: (value: string) => void;
	disabled?: boolean;
	placeholder?: string;
	error?: string;
	className?: string;
};

function Wrapper({ id, label, error, className, children }: { id: string; label: string; error?: string; className?: string; children: React.ReactNode }) {
	return (
		<div className={cn('grid content-start gap-2', className)}>
			<Label htmlFor={id}>{label}</Label>
			{children}
			{error && <p className="text-destructive text-xs">{error}</p>}
		</div>
	);
}

export function IconInput({ icon: Icon, label, value, onChange, error, className, ...props }: TTextProps & { icon: LucideIcon; type?: string; inputMode?: 'numeric' }) {
	const id = useId();

	return (
		<Wrapper id={id} label={label} error={error} className={className}>
			<div className="relative">
				<Icon className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
				<Input id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} className="pl-9" {...props} />
			</div>
		</Wrapper>
	);
}

/** A phone number with its extension beside it */
export function PhoneInput({ icon: Icon, label, value, onChange, extension, onExtensionChange, disabled, extensionDisabled, placeholder }: TTextProps & { icon: LucideIcon; extension: string; onExtensionChange: (value: string) => void; extensionDisabled?: boolean }) {
	const id = useId();

	return (
		<Wrapper id={id} label={label}>
			<div className="flex gap-2">
				<div className="relative min-w-0 flex-1">
					<Icon className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
					<Input id={id} type="tel" value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} placeholder={placeholder ?? 'Phone number'} className="pl-9" />
				</div>
				<Input aria-label={`${label} extension`} value={extension} onChange={(e) => onExtensionChange(e.target.value)} disabled={extensionDisabled} placeholder="Ext." maxLength={10} className="w-24 shrink-0" />
			</div>
		</Wrapper>
	);
}

export function AreaInput({ label, value, onChange, error, className, rows = 3, ...props }: TTextProps & { rows?: number }) {
	const id = useId();

	return (
		<Wrapper id={id} label={label} error={error} className={className}>
			<Textarea id={id} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} {...props} />
		</Wrapper>
	);
}

/** One picture: chosen from the media library or uploaded */
export function AssetInput({ label, description, value, onChange, disabled }: { label: string; description: string; value: string; onChange: (url: string) => void; disabled: boolean }) {
	const [busy, setBusy] = useState(false);
	const hasLibrary = useCan('menu.media.view');

	const upload = async (file: File | undefined) => {
		if (!file) return;

		setBusy(true);
		try {
			const { data } = await uploadImage({ file, folder: 'uploads' });
			onChange(data.url);
		} catch (error) {
			toastUploadError(error, 'image');
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="grid content-start gap-2">
			<p className="text-sm font-medium">{label}</p>
			<p className="text-muted-foreground text-sm">{description}</p>
			<div className="flex items-center gap-3 rounded-md border p-3">
				<div className="bg-muted/40 flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-md border">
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
							<MediaPicker images onPick={([asset]) => onChange(asset.url)}>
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
								<input type="file" accept="image/*" aria-label={`Upload ${label.toLowerCase()}`} className="sr-only" disabled={busy} onChange={(e) => upload(e.target.files?.[0])} />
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
