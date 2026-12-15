'use client';

/** Inputs shared by the element and block forms */
import { useId, useState } from 'react';
import { ArrowDown, ArrowUp, Images, Loader2, Plus, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { uploadImage } from '@/features/upload/apis/upload.api';
import { toastUploadError } from '@/libs/toast';
import { MediaPicker } from '@/modules/page-builder/ui/components/media/media-picker';
import { useCan } from '@/modules/page-builder/ui/hooks/use-content';

export function TextField({ label, value, onChange, rows, hint }: { label: string; value: string; onChange: (value: string) => void; rows?: number; hint?: string }) {
	const id = useId();

	return (
		<div className="grid gap-1.5">
			<Label htmlFor={id}>{label}</Label>
			{rows ? (
				<Textarea id={id} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
			) : (
				<Input id={id} value={value} onChange={(e) => onChange(e.target.value)} />
			)}
			{hint && <p className="text-xs text-muted-foreground">{hint}</p>}
		</div>
	);
}

export function SwitchField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
	const id = useId();

	return (
		<div className="flex items-center justify-between gap-3">
			<Label htmlFor={id}>{label}</Label>
			<Switch id={id} checked={checked} onCheckedChange={onChange} />
		</div>
	);
}

/** An image address, typed or filled in by uploading */
export function ImageField({ label = 'Image address', value, onChange }: { label?: string; value: string; onChange: (url: string) => void }) {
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
		<div className="grid gap-2">
			<TextField label={label} value={value} onChange={onChange} />
			<Button variant="outline" size="sm" asChild disabled={busy}>
				<label className="cursor-pointer">
					{busy ? <Loader2 className="size-4 mr-2 animate-spin" /> : <Upload className="size-4 mr-2" />}
					Upload image
					<input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => upload(e.target.files?.[0])} />
				</label>
			</Button>
			{hasLibrary && (
				<MediaPicker images onPick={([asset]) => onChange(asset.url)}>
					<Button type="button" variant="outline" size="sm">
						<Images className="mr-2 size-4" />
						Choose from library
					</Button>
				</MediaPicker>
			)}
		</div>
	);
}

export type TItemField<T> = { key: keyof T & string; label: string; kind?: 'text' | 'textarea' | 'image' };

interface ItemsFieldProps<T> {
	/** What one entry is called, such as "slide" */
	noun: string;
	items: T[];
	fields: TItemField<T>[];
	/** What a new entry starts as */
	blank: T;
	max: number;
	onChange: (items: T[]) => void;
}

/** A list of entries that all have the same text and image fields */
export function ItemsField<T extends Record<string, string>>({ noun, items, fields, blank, max, onChange }: ItemsFieldProps<T>) {
	const set = (index: number, key: string, value: string) => onChange(items.map((item, i) => (i === index ? { ...item, [key]: value } : item)));
	const move = (index: number, offset: -1 | 1) => {
		const next = [...items];
		[next[index], next[index + offset]] = [next[index + offset], next[index]];
		onChange(next);
	};

	return (
		<div className="grid gap-3">
			{items.map((item, index) => (
				<fieldset key={index} className="grid gap-2 rounded-md border p-2">
					<div className="flex items-center gap-1">
						<legend className="text-sm font-medium capitalize">
							{noun} {index + 1}
						</legend>
						<Button variant="ghost" size="sm" className="ml-auto h-7 w-7 p-0" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Move ${noun} ${index + 1} up`}>
							<ArrowUp className="size-4" />
						</Button>
						<Button variant="ghost" size="sm" className="h-7 w-7 p-0" disabled={index === items.length - 1} onClick={() => move(index, 1)} aria-label={`Move ${noun} ${index + 1} down`}>
							<ArrowDown className="size-4" />
						</Button>
						<Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" onClick={() => onChange(items.filter((_, i) => i !== index))} aria-label={`Remove ${noun} ${index + 1}`}>
							<Trash2 className="size-4" />
						</Button>
					</div>
					{fields.map((field) =>
						field.kind === 'image' ? (
							<ImageField key={field.key} label={field.label} value={item[field.key]} onChange={(value) => set(index, field.key, value)} />
						) : (
							<TextField key={field.key} label={field.label} rows={field.kind === 'textarea' ? 3 : undefined} value={item[field.key]} onChange={(value) => set(index, field.key, value)} />
						),
					)}
				</fieldset>
			))}
			<Button variant="outline" size="sm" disabled={items.length >= max} onClick={() => onChange([...items, { ...blank }])}>
				<Plus className="size-4 mr-1" />
				Add {noun}
			</Button>
		</div>
	);
}
