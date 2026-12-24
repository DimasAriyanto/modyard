'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { MediaBrowser } from '@/features/media';
import type { TMediaAsset } from '@/contracts/media';

interface MediaPickerProps {
	/** The button that opens the library */
	children: React.ReactNode;
	images?: boolean;
	multiple?: boolean;
	/** The heading of the dialog */
	title?: string;
	onPick: (assets: TMediaAsset[]) => void;
}

export function MediaPicker({ children, images, multiple, title = 'Media library', onPick }: MediaPickerProps) {
	const [open, setOpen] = useState(false);
	const [selected, setSelected] = useState<TMediaAsset[]>([]);

	// Functional updates, as several uploads may finish one after another
	const toggle = (asset: TMediaAsset) =>
		setSelected((current) => {
			if (current.some((item) => item.id === asset.id)) return current.filter((item) => item.id !== asset.id);

			return multiple ? [...current, asset] : [asset];
		});

	return (
		<Dialog
			open={open}
			onOpenChange={(value) => {
				setOpen(value);
				if (value) setSelected([]);
			}}
		>
			<DialogTrigger asChild>{children}</DialogTrigger>
			<DialogContent className="flex max-h-[85vh] flex-col sm:max-w-4xl" aria-describedby={undefined}>
				<DialogHeader>
					<DialogTitle>{title}</DialogTitle>
				</DialogHeader>
				<div className="min-h-0 flex-1 overflow-y-auto p-0.5">
					<MediaBrowser images={images} selected={selected} onToggle={toggle} />
				</div>
				<DialogFooter>
					<Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
					<Button
						type="button"
						disabled={!selected.length}
						onClick={() => {
							onPick(selected);
							setOpen(false);
						}}
					>
						{multiple ? `Add ${selected.length || ''} selected` : 'Use this file'}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
