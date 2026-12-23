'use client';

import { ChoiceField } from '@/modules/page-builder/ui/components/editor/choice-field';
import { TextField } from '@/modules/page-builder/ui/components/editor/fields';
import type { TFieldsProps } from '../ui-types';
import { patchOf } from '../patch';
import { EMBED_PROVIDERS, embedOf } from '../../embed-providers';
import { EMBED_HEIGHTS } from './content';

const HEIGHT_CHOICES: [string, string][] = [['', 'Automatic'], ...EMBED_HEIGHTS.map((height): [string, string] => [String(height), `${height} px`])];

export function EmbedFields({ element, onChange }: TFieldsProps<'embed'>) {
	const patch = patchOf(onChange);
	const { url, height, title } = element.content;
	const found = embedOf(url);

	return (
		<>
			<TextField label="Link" value={url} onChange={(value) => patch(element, { url: value })} hint={found ? `Shows ${found.label}.` : undefined} />
			<p className="text-xs text-muted-foreground">Works with links from {Object.values(EMBED_PROVIDERS).map((provider) => provider.label).join(', ')}. Other links are not saved.</p>
			<ChoiceField label="Height" value={height ? String(height) : ''} options={HEIGHT_CHOICES} onChange={(value) => patch(element, { height: value ? Number(value) : undefined })} />
			<TextField label="Description for screen readers" value={title ?? ''} onChange={(value) => patch(element, { title: value })} />
		</>
	);
}
