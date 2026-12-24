'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MediaBrowser, StockPhotoBrowser } from '@/features/media';
import { trackStockPhotoUse } from '@/features/media/apis/media.api';
import { useStockStatus } from '@/features/media/hooks/use-media';
import type { TStockPhoto } from '@/contracts/stock-photo';
import type { TMediaAsset } from '@/contracts/media';

interface MediaPickerProps {
	/** The button that opens the library */
	children: React.ReactNode;
	images?: boolean;
	multiple?: boolean;
	/** The heading of the dialog */
	title?: string;
	onPick: (assets: TMediaAsset[]) => void;
	/** Also offers free photos to search, when the server has them set up. A chosen photo is not copied into the library */
	onPickStock?: (photo: TStockPhoto) => void;
}

export function MediaPicker({ children, images, multiple, title = 'Media library', onPick, onPickStock }: MediaPickerProps) {
	const [open, setOpen] = useState(false);
	const [selected, setSelected] = useState<TMediaAsset[]>([]);
	const [tab, setTab] = useState('library');
	const [photo, setPhoto] = useState<TStockPhoto | null>(null);
	const stockStatus = useStockStatus(!!onPickStock && open);
	const hasStock = !!onPickStock && !!stockStatus.data?.data.enabled;
	const onStock = hasStock && tab === 'stock';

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
				if (value) {
					setSelected([]);
					setPhoto(null);
					setTab('library');
				}
			}}
		>
			<DialogTrigger asChild>{children}</DialogTrigger>
			<DialogContent className="flex max-h-[85vh] flex-col sm:max-w-4xl" aria-describedby={undefined}>
				<DialogHeader>
					<DialogTitle>{title}</DialogTitle>
				</DialogHeader>
				<div className="min-h-0 flex-1 overflow-y-auto p-0.5">
					{hasStock ? (
						<Tabs value={tab} onValueChange={setTab}>
							<TabsList>
								<TabsTrigger value="library">Library</TabsTrigger>
								<TabsTrigger value="stock">Stock photos</TabsTrigger>
							</TabsList>
							<TabsContent value="library" className="pt-3">
								<MediaBrowser images={images} selected={selected} onToggle={toggle} />
							</TabsContent>
							<TabsContent value="stock" className="pt-3">
								<StockPhotoBrowser selected={photo} onSelect={setPhoto} />
							</TabsContent>
						</Tabs>
					) : (
						<MediaBrowser images={images} selected={selected} onToggle={toggle} />
					)}
				</div>
				<DialogFooter>
					<Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
					<Button
						type="button"
						disabled={onStock ? !photo : !selected.length}
						onClick={() => {
							if (onStock && photo) {
								// The photo service asks to be told when a photo is used; failing to tell it must not stop the choice
								trackStockPhotoUse(photo.id).catch(() => undefined);
								onPickStock?.(photo);
							} else {
								onPick(selected);
							}
							setOpen(false);
						}}
					>
						{onStock ? 'Use this photo' : multiple ? `Add ${selected.length || ''} selected` : 'Use this file'}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
