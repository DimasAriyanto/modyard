import { useState } from 'react';
import { Smile } from 'lucide-react';
import { cn } from '@/libs/utils';
import { Icon, type IconName } from '@/components/icon';
import { ICON_BOX, ICON_FILL_CLASSES, ICON_GLYPH, ICON_SHAPE_CLASSES, JUSTIFY } from '@/modules/page-builder/elements/look';
import { TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { Button } from '@/components/ui/button';
import { IconDialog } from '@/modules/page-builder/ui/components/editor/icon-dialog';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

/** The icon in use, with a button that opens the grid to change it */
function IconPicker({ value, onChange }: { value: string; onChange: (name: string) => void }) {
	const [open, setOpen] = useState(false);

	return (
		<div className="grid gap-2">
			<p className="text-sm font-medium">Icon</p>
			<Button type="button" variant="outline" className="justify-start gap-2" onClick={() => setOpen(true)}>
				{value ? <Icon name={value as IconName} className="size-4" /> : null}
				{value ? `${value}, change` : 'Choose an icon'}
			</Button>
			<IconDialog open={open} value={value} onPick={onChange} onClose={() => setOpen(false)} />
		</div>
	);
}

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
