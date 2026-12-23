import { z } from 'zod';
import { defineContent, linkUrl, text } from '../define';

export const MAX_PLANS = 6;
export const MAX_PLAN_FEATURES = 20;

/** Prices are words, not sums: "$19", "From 49", "Free", "Ask us" */
export const pricingTableContent = defineContent({
	label: 'Pricing table',
	shape: {
		columns: z.number().int().min(1).max(4),
		items: z
			.array(
				z.object({
					name: text(100),
					price: text(40),
					/** "per month", "once" */
					period: text(40),
					text: text(300),
					features: z.array(text(200)).max(MAX_PLAN_FEATURES),
					buttonLabel: text(100),
					buttonUrl: linkUrl,
					/** One plan can stand out from the others */
					highlighted: z.boolean().optional(),
					badge: text(40).optional(),
				}),
			)
			.max(MAX_PLANS),
	},
	defaults: { columns: 3, items: [{ name: 'Plan', price: '$0', period: 'per month', text: '', features: ['A feature'], buttonLabel: 'Choose plan', buttonUrl: '' }] },
});
