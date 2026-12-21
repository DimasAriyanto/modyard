/** Simple outline marks for the networks a Social icons element can link to. Drawn for this project in the style of the other icons (24 x 24, a 2 px stroke); they hint at the network rather than copy its logo */
import { Globe, Mail } from 'lucide-react';
import type { TPageElement } from '@/modules/page-builder/contracts';

export type TNetwork = Extract<TPageElement, { type: 'social' }>['content']['items'][number]['network'];

export const SOCIAL_NAMES: Record<TNetwork, string> = {
	facebook: 'Facebook',
	instagram: 'Instagram',
	x: 'X',
	linkedin: 'LinkedIn',
	youtube: 'YouTube',
	tiktok: 'TikTok',
	whatsapp: 'WhatsApp',
	github: 'GitHub',
	email: 'Email',
	website: 'Website',
};

// Each mark is a few strokes
const STROKES: Partial<Record<TNetwork, string[]>> = {
	facebook: ['M15 4h-2a4 4 0 0 0-4 4v3H7v4h2v5h4v-5h2l1-4h-3V8a1 1 0 0 1 1-1h1V4Z'],
	instagram: ['M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5Z', 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z', 'M17.5 6.5h.01'],
	x: ['M4 4l16 16', 'M20 4 4 20'],
	linkedin: ['M6 10v8', 'M6 6.5v.01', 'M10 18v-8', 'M10 13a3 3 0 0 1 6 0v5'],
	youtube: ['M6 5h12a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4Z', 'M10 9l5 3-5 3Z'],
	tiktok: ['M14 4v10a3.5 3.5 0 1 1-3.5-3.5', 'M14 4c0 2.5 2 4 4.5 4'],
	whatsapp: ['M4 20l1.3-4A8 8 0 1 1 8.2 18.7L4 20Z', 'M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-.8.8c-1-.4-1.8-1.2-2.2-2.2l.8-.8-1-2L9 9.5Z'],
	github: ['M8 9l-4 3 4 3', 'M16 9l4 3-4 3', 'M13.5 6l-3 12'],
};

export function SocialGlyph({ network, className }: { network: TNetwork; className?: string }) {
	if (network === 'email') return <Mail className={className} aria-hidden />;
	if (network === 'website') return <Globe className={className} aria-hidden />;

	return (
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden focusable="false">
			{STROKES[network]?.map((d) => <path key={d} d={d} />)}
		</svg>
	);
}
