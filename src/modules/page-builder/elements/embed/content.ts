import { z } from 'zod';
import { EMBED_PROVIDERS, embedOf } from '../../embed-providers';
import { defineContent, text } from '../define';

export const EMBED_HEIGHTS = [300, 450, 600, 800, 1000] as const;
const PROVIDER_NAMES = Object.values(EMBED_PROVIDERS).map((provider) => provider.label).join(', ');

/** The same check the page makes, so a request that skips the editor cannot save a link the page would refuse */
const embedLink = z
	.string()
	.max(2500)
	.refine((value) => value.trim() === '' || embedOf(value) !== null, `Use a link from ${PROVIDER_NAMES}`);

export const embedContent = defineContent({
	label: 'Embed',
	shape: {
		url: embedLink,
		/** Taller than the provider's own height, for a long form or a calendar */
		height: z.number().int().min(200).max(1200).optional(),
		/** What it shows, for people who cannot see it */
		title: text(150).optional(),
	},
	defaults: { url: '' },
});
