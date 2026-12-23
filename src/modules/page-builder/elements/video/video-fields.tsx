'use client';

import { FileVideo } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MediaPicker } from '@/components/media-picker';
import { mediaAddress } from '@/contracts/media';
import { ChoiceField } from '@/modules/page-builder/ui/components/editor/choice-field';
import { ImageField, TextField } from '@/modules/page-builder/ui/components/editor/fields';
import type { TFieldsProps } from '../ui-types';
import { patchOf } from '../patch';
import { VIDEO_RATIOS } from './content';

const RATIO_LABELS: Record<(typeof VIDEO_RATIOS)[number], string> = { video: '16:9', wide: '21:9', standard: '4:3', square: '1:1', portrait: '9:16' };

export function VideoFields({ element, onChange }: TFieldsProps<'video'>) {
	const patch = patchOf(onChange);
	const { url, poster, ratio, title } = element.content;

	return (
		<>
			<TextField label="YouTube, Vimeo or video file address" value={url} onChange={(value) => patch(element, { url: value })} />
			<MediaPicker onPick={([asset]) => asset && patch(element, { url: mediaAddress(asset) })}>
				<Button type="button" variant="outline" size="sm" className="justify-self-start">
					<FileVideo className="mr-1 size-4" />
					Choose from the library
				</Button>
			</MediaPicker>
			<ImageField label="Cover picture" value={poster ?? ''} onChange={(value) => patch(element, { poster: value })} />
			<p className="text-xs text-muted-foreground">The cover shows on video files. YouTube and Vimeo use their own.</p>
			<ChoiceField label="Shape" value={ratio ?? 'video'} options={VIDEO_RATIOS.map((value) => [value, RATIO_LABELS[value]])} onChange={(value) => patch(element, { ratio: value as (typeof VIDEO_RATIOS)[number] })} />
			<TextField label="Description for screen readers" value={title ?? ''} onChange={(value) => patch(element, { title: value })} />
		</>
	);
}
