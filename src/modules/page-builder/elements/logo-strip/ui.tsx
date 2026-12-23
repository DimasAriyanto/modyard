import { Award } from 'lucide-react';
import { cn } from '@/libs/utils';
import { Picture } from '@/modules/page-builder/ui/components/render/parts';
import { ItemsField, SwitchField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';
import { MAX_LOGOS } from './content';

type TLogo = { url: string; alt: string; linkUrl: string };

function Logo({ logo, grayscale, hidden }: { logo: TLogo; grayscale: boolean; hidden?: boolean }) {
	const picture = <Picture src={logo.url} alt={hidden ? '' : logo.alt} className={cn('h-10 w-auto max-w-40 object-contain transition', grayscale && 'opacity-70 grayscale hover:opacity-100 hover:grayscale-0')} />;

	return logo.linkUrl ? (
		<a href={logo.linkUrl} tabIndex={hidden ? -1 : undefined} aria-hidden={hidden || undefined} className="shrink-0">
			{picture}
		</a>
	) : (
		<span className="shrink-0" aria-hidden={hidden || undefined}>
			{picture}
		</span>
	);
}

export const logoStripUi = defineUi('logo-strip', {
	icon: Award,
	body: ({ element, editing }) => {
		const logos = element.content.items.filter((item) => item.url);
		if (!logos.length) return null;
		const grayscale = element.content.grayscale ?? false;
		// On the canvas nothing moves, so the logos can be selected and read
		const scrolling = (element.content.scroll ?? false) && !editing;

		if (!scrolling) {
			return (
				<div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-6">
					{logos.map((logo, index) => (
						<Logo key={index} logo={logo} grayscale={grayscale} />
					))}
				</div>
			);
		}

		return (
			<div className="overflow-hidden motion-reduce:overflow-visible">
				{/* The copy is only there to close the loop, so it is hidden from screen readers and from those who want no motion */}
				<div className="animate-logo-scroll flex w-max items-center gap-10 pr-10 hover:[animation-play-state:paused] motion-reduce:w-auto motion-reduce:animate-none motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:gap-y-6">
					{logos.map((logo, index) => (
						<Logo key={index} logo={logo} grayscale={grayscale} />
					))}
					{logos.map((logo, index) => (
						<div key={`copy-${index}`} className="motion-reduce:hidden">
							<Logo logo={logo} grayscale={grayscale} hidden />
						</div>
					))}
				</div>
			</div>
		);
	},
	Fields: ({ element, onChange }) => {
		const patch = patchOf(onChange);
		return (
			<>
				<SwitchField label="Grey until hovered" checked={element.content.grayscale ?? false} onChange={(grayscale) => patch(element, { grayscale })} />
				<SwitchField label="Scroll slowly" checked={element.content.scroll ?? false} onChange={(scroll) => patch(element, { scroll })} />
				<ItemsField
					noun="logo"
					items={element.content.items}
					fields={[{ key: 'url', label: 'Logo', kind: 'image' }, { key: 'alt', label: 'Name' }, { key: 'linkUrl', label: 'Link' }]}
					blank={{ url: '', alt: '', linkUrl: '' }}
					max={MAX_LOGOS}
					onChange={(items) => patch(element, { items })}
				/>
			</>
		);
	},
});
