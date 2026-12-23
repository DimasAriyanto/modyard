import { MousePointerClick } from 'lucide-react';
import { cn } from '@/libs/utils';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { ButtonLink } from '@/modules/page-builder/ui/components/render/parts';
import { JUSTIFY } from '@/modules/page-builder/elements/look';
import { defineUi } from '../ui-types';
import { ButtonFields } from './button-fields';

// Literal class names, so Tailwind finds them
const GAP = { sm: 'gap-2', md: 'gap-3', lg: 'gap-5' } as const;
const STACK_ALIGN = { left: 'items-start', center: 'items-center', right: 'items-end' } as const;

export const buttonUi = defineUi('button', {
	icon: MousePointerClick,
	inline: true,
	body: ({ element, inline }) => {
		const { align } = element.settings;
		const { size, direction, gap, moreButtons = [] } = element.content;
		const buttons = [
			{ label: element.content.label, url: element.content.url, variant: element.content.variant, newTab: element.content.newTab, download: element.content.download, path: 'label' },
			...moreButtons.map((button, index) => ({ ...button, path: `moreButtons.${index}.label` })),
		].filter((button) => button.label || inline);
		if (!buttons.length) return null;

		return (
			<div className={cn('flex', direction === 'stack' ? ['flex-col', STACK_ALIGN[align]] : ['flex-wrap', JUSTIFY[align]], GAP[gap ?? 'md'])}>
				{buttons.map((button) => (
					<ButtonLink key={button.path} label={button.label} url={button.url} variant={button.variant} size={size} newTab={button.newTab} download={button.download}>
						{inline && <InlineText as="span" single value={button.label} placeholder="Button" active={inline.active} onCommit={(text) => inline.onText(button.path, text)} />}
					</ButtonLink>
				))}
			</div>
		);
	},
	Fields: (props) => <ButtonFields {...props} />,
});
