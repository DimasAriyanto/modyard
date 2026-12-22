import { ArrowUp, Plus, Share2, Trash2 } from 'lucide-react';
import { cn } from '@/libs/utils';
import { SOCIAL_NAMES, SocialGlyph } from '@/modules/page-builder/ui/components/render/social-glyphs';
import { ICON_BOX, ICON_FILL_CLASSES, ICON_GLYPH, ICON_SHAPE_CLASSES, JUSTIFY } from '@/modules/page-builder/elements/look';
import { TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { ChoiceField } from '@/modules/page-builder/ui/components/editor/choice-field';
import { Button } from '@/components/ui/button';
import { SOCIAL_NETWORKS } from '@/modules/page-builder/contracts';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

export const socialUi = defineUi('social', {
	icon: Share2,
	colored: true,
	body: ({ element, inline }) => {
		const { align } = element.settings;
		const { items, size = 'sm', shape = 'circle', fill = 'soft' } = element.content;
		// On the canvas every one is shown, even without an address yet, so it can be seen while it is filled in
		const shown = inline ? items : items.filter((item) => item.url);
		if (!shown.length) return null;

		return (
			<ul className={cn('flex flex-wrap gap-3', JUSTIFY[align])}>
				{shown.map((item, index) => {
					const glyph = <SocialGlyph network={item.network} className={ICON_GLYPH[size]} />;
					const look = shape === 'none' ? glyph : <span className={cn('inline-flex items-center justify-center', ICON_BOX[size], ICON_SHAPE_CLASSES[shape], ICON_FILL_CLASSES[fill])}>{glyph}</span>;
					const outside = /^https?:/i.test(item.url);

					return (
						<li key={index}>
							{item.url ? (
								<a href={item.url} aria-label={SOCIAL_NAMES[item.network]} {...(outside && { target: '_blank', rel: 'noopener noreferrer' })}>
									{look}
								</a>
							) : (
								look
							)}
						</li>
					);
				})}
			</ul>
		);
	},
	Fields: ({ element, onChange }) => {
		const patch = patchOf(onChange);
		const { items } = element.content;
		const set = (next: typeof items) => patch(element, { items: next });
		const move = (index: number) => set(items.map((item, at) => (at === index ? items[index - 1] : at === index - 1 ? items[index] : item)));

		return (
			<div className="grid gap-3">
				{items.map((item, index) => (
					<fieldset key={index} className="grid gap-2 rounded-md border p-2">
						<div className="flex items-center gap-1">
							<legend className="text-sm font-medium">Link {index + 1}</legend>
							<Button variant="ghost" size="sm" className="ml-auto h-7 w-7 p-0" disabled={index === 0} onClick={() => move(index)} aria-label={`Move link ${index + 1} up`}>
								<ArrowUp className="size-4" />
							</Button>
							<Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" onClick={() => set(items.filter((_, at) => at !== index))} aria-label={`Remove link ${index + 1}`}>
								<Trash2 className="size-4" />
							</Button>
						</div>
						<ChoiceField label="Network" value={item.network} options={SOCIAL_NETWORKS.map((network) => [network, SOCIAL_NAMES[network]])} onChange={(network) => set(items.map((other, at) => (at === index ? { ...other, network: network as typeof item.network } : other)))} />
						<TextField label="Address" hint={item.network === 'email' ? 'Such as mailto:hello@example.com' : 'The full address of the profile'} value={item.url} onChange={(url) => set(items.map((other, at) => (at === index ? { ...other, url } : other)))} />
					</fieldset>
				))}
				<Button variant="outline" size="sm" disabled={items.length >= 12} onClick={() => set([...items, { network: 'website', url: '' }])}>
					<Plus className="mr-1 size-4" />
					Add link
				</Button>
			</div>
		);
	},
});
