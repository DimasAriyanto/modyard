import { MousePointerClick } from 'lucide-react';
import { cn } from '@/libs/utils';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { ButtonLink } from '@/modules/page-builder/ui/components/render/parts';
import { JUSTIFY } from '@/modules/page-builder/elements/look';
import { SwitchField, TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { ChoiceField } from '@/modules/page-builder/ui/components/editor/choice-field';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

export const buttonUi = defineUi('button', {
	icon: MousePointerClick,
	inline: true,
	body: ({ element, inline }) => {
		const { align } = element.settings;
		const { label, url, variant, newTab } = element.content;
		if (!label && !inline) return null;
		return (
			<div className={cn('flex', JUSTIFY[align])}>
				<ButtonLink label={label} url={url} variant={variant} newTab={newTab}>
					{inline && <InlineText as="span" single value={label} placeholder="Button" active={inline.active} onCommit={(text) => inline.onText('label', text)} />}
				</ButtonLink>
			</div>
		);
	},
	Fields: ({ element, onChange }) => {
		const patch = patchOf(onChange);
		return (
			<>
				<TextField label="Label" value={element.content.label} onChange={(label) => patch(element, { label })} />
				<TextField label="Link" value={element.content.url} onChange={(url) => patch(element, { url })} />
				<ChoiceField
					buttons
					label="Style"
					value={element.content.variant}
					options={[['primary', 'Filled'], ['outline', 'Outline']]}
					onChange={(variant) => patch(element, { variant: variant as 'primary' | 'outline' })}
				/>
				<SwitchField label="Open in a new tab" checked={element.content.newTab} onChange={(newTab) => patch(element, { newTab })} />
			</>
		);
	},
});
