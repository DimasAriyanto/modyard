import { Smile } from 'lucide-react';
import { cn } from '@/libs/utils';
import { Icon, type IconName } from '@/components/icon';
import { ICON_BOX, ICON_FILL_CLASSES, ICON_GLYPH, ICON_SHAPE_CLASSES, JUSTIFY } from '@/modules/page-builder/elements/look';
import { TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { IconPicker } from '@/modules/page-builder/ui/components/editor/icon-picker';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

export const iconUi = defineUi('icon', {
	icon: Smile,
	colored: true,
	body: ({ element }) => {
		const { align } = element.settings;
		const { name, link, size = 'md', shape = 'none', fill = 'soft' } = element.content;
		if (!name) return null;
		const glyph = <Icon name={name as IconName} className={ICON_GLYPH[size]} aria-hidden />;
		const look = shape === 'none' ? glyph : <span className={cn('inline-flex items-center justify-center', ICON_BOX[size], ICON_SHAPE_CLASSES[shape], ICON_FILL_CLASSES[fill])}>{glyph}</span>;

		return <div className={cn('flex', JUSTIFY[align])}>{link ? <a href={link} aria-label={name}>{look}</a> : look}</div>;
	},
	Fields: ({ element, onChange }) => {
		const patch = patchOf(onChange);
		return (
			<>
				<IconPicker value={element.content.name} onChange={(name) => patch(element, { name })} />
				<TextField label="Link address" hint="Optional. Makes the icon a link" value={element.content.link} onChange={(link) => patch(element, { link })} />
			</>
		);
	},
});
