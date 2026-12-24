/** A picture behind the content of a section or a column, with the wash over it that keeps the text readable */
import { cn } from '@/libs/utils';
import { STOCK_SERVICE_NAME, STOCK_SERVICE_URL, type TImageCredit } from '@/contracts/stock-photo';
import type { TImageFocus, TImageOverlay } from '@/modules/page-builder/contracts';
import { Picture } from './parts';

// Spelled out because Tailwind only sees class names that appear literally in the source
const OVERLAYS = { none: '', light: 'bg-black/25', medium: 'bg-black/50', strong: 'bg-black/70', bright: 'bg-background/70' };
const FOCUS = { center: 'object-center', top: 'object-top', bottom: 'object-bottom', left: 'object-left', right: 'object-right' };

/** The text colour that reads on the picture: light on the dark washes and on none, dark on the bright one */
export const imageTextClass = (overlay: TImageOverlay = 'none') => (overlay === 'bright' ? 'text-foreground' : 'text-white');

/** Goes first inside a node that is `relative isolate`, and sits behind everything else in it */
export function ImageLayer({ src, focus = 'center', overlay = 'none' }: { src: string; focus?: TImageFocus; overlay?: TImageOverlay }) {
	return (
		// Clips the picture to the corners of the box without clipping what hangs outside it, such as the bar of the selected node
		<div aria-hidden className="absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
			<Picture src={src} alt="" className={cn('absolute inset-0 size-full object-cover', FOCUS[focus])} />
			{overlay !== 'none' && <div className={cn('absolute inset-0', OVERLAYS[overlay])} />}
		</div>
	);
}

/** The small line that names who took a stock photo, in the corner of the box the photo is behind. Both names link to where they can be found */
export function ImageCreditLine({ credit }: { credit: TImageCredit }) {
	return (
		<p className="bg-background/70 text-foreground absolute right-2 bottom-2 z-10 rounded px-1.5 py-0.5 text-[11px] leading-tight">
			Photo by{' '}
			<a href={credit.url} target="_blank" rel="noopener noreferrer" className="underline">
				{credit.name}
			</a>{' '}
			on{' '}
			<a href={STOCK_SERVICE_URL} target="_blank" rel="noopener noreferrer" className="underline">
				{STOCK_SERVICE_NAME}
			</a>
		</p>
	);
}
