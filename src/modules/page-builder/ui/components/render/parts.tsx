/** Small pieces shared by elements and blocks */
import { cn } from '@/libs/utils';
import { InlineText } from './inline-text';
import { plain } from './plain-text';

// Literal class names, so Tailwind finds them. Index = number of columns
export const GRID_COLUMNS: Record<number, string> = {
	1: '',
	2: '@2xl:grid-cols-2',
	3: '@2xl:grid-cols-2 @5xl:grid-cols-3',
	4: '@2xl:grid-cols-2 @5xl:grid-cols-4',
	5: '@2xl:grid-cols-3 @5xl:grid-cols-5',
	6: '@2xl:grid-cols-3 @5xl:grid-cols-6',
};

// Any address can be entered, so next/image (which needs a host allowlist) is not used
export function Picture({ src, alt, className }: { src: string; alt: string; className?: string }) {
	// eslint-disable-next-line @next/next/no-img-element
	return <img src={src} alt={alt} loading="lazy" className={className} />;
}

// Literal class names, so Tailwind finds them
const BUTTON_SIZE_CLASS = { sm: 'px-3 py-1.5 text-xs', md: 'px-5 py-2.5 text-sm', lg: 'px-7 py-3.5 text-base' } as const;
const BUTTON_VARIANT_CLASS = {
	// Stays visible on a section that is itself in the primary colour
	primary: 'bg-primary text-primary-foreground in-data-[background=primary]:bg-background in-data-[background=primary]:text-foreground',
	secondary: 'bg-secondary text-secondary-foreground',
	outline: 'border border-current',
	ghost: 'hover:bg-current/10',
	link: 'underline underline-offset-4',
} as const;

interface ButtonLinkProps {
	label: string;
	url: string;
	variant?: keyof typeof BUTTON_VARIANT_CLASS;
	size?: keyof typeof BUTTON_SIZE_CLASS;
	newTab?: boolean;
	/** The file is saved rather than opened */
	download?: boolean;
}

export function ButtonLink({ label, url, variant = 'primary', size = 'md', newTab, download, children }: ButtonLinkProps & { children?: React.ReactNode }) {
	return (
		<a
			data-slot="button"
			// With its own content the label is typed in place on the canvas, so the button must not be a working link
			href={children ? undefined : url || undefined}
			target={newTab ? '_blank' : undefined}
			rel={newTab ? 'noopener noreferrer' : undefined}
			download={download && !children ? '' : undefined}
			className={cn('inline-flex items-center rounded-md font-medium transition-opacity hover:opacity-90', BUTTON_SIZE_CLASS[size], BUTTON_VARIANT_CLASS[variant])}
		>
			{children ?? plain(label)}
		</a>
	);
}

interface CardProps {
	imageUrl: string;
	title: string;
	text: string;
	linkUrl: string;
	linkLabel: string;
}

/** On the editor canvas the texts of a card are typed in place; `onText` gets `title`, `text` or `linkLabel` */
type TCardInline = { active: boolean; onText: (field: 'title' | 'text' | 'linkLabel', text: string) => void };

export function Card({ imageUrl, title, text, linkUrl, linkLabel, inline }: CardProps & { inline?: TCardInline }) {
	return (
		<article className="flex h-full flex-col overflow-hidden rounded-lg border border-current/15 text-left">
			{imageUrl && <Picture src={imageUrl} alt="" className="aspect-video w-full object-cover" />}
			<div className="flex flex-1 flex-col gap-2 p-4">
				{inline ? (
					<>
						<InlineText as="h3" single value={title} placeholder="Title" active={inline.active} onCommit={(value) => inline.onText('title', value)} className="font-semibold" />
						{(text || inline.active) && <InlineText as="p" value={text} placeholder="Description" active={inline.active} onCommit={(value) => inline.onText('text', value)} className="text-sm whitespace-pre-line opacity-80" />}
						{linkUrl && (
							// Not a working link on the canvas, so the label can be typed into
							<span className="mt-auto pt-2 text-sm font-medium">
								<InlineText as="span" single value={linkLabel} placeholder="Read more" active={inline.active} onCommit={(value) => inline.onText('linkLabel', value)} /> →
							</span>
						)}
					</>
				) : (
					<>
						{title && <h3 className="font-semibold">{plain(title)}</h3>}
						{text && <p className="text-sm whitespace-pre-line opacity-80">{plain(text)}</p>}
					</>
				)}
				{!inline && linkUrl && (
					<a href={linkUrl} className="mt-auto pt-2 text-sm font-medium underline-offset-4 hover:underline">
						{linkLabel ? plain(linkLabel) : 'Read more'} →
					</a>
				)}
			</div>
		</article>
	);
}
