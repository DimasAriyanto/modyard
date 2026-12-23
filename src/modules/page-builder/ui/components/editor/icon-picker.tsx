'use client';

import { useState } from 'react';
import { Icon, type IconName } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { IconDialog } from './icon-dialog';

/** The icon in use, with a button that opens the grid to change it. An empty `value` means none */
export function IconPicker({ value, onChange, label = 'Icon' }: { value: string; onChange: (name: string) => void; label?: string }) {
	const [open, setOpen] = useState(false);

	return (
		<div className="grid gap-2">
			<p className="text-sm font-medium">{label}</p>
			<Button type="button" variant="outline" className="justify-start gap-2" onClick={() => setOpen(true)}>
				{value ? <Icon name={value as IconName} className="size-4" /> : null}
				{value ? `${value}, change` : 'Choose an icon'}
			</Button>
			<IconDialog open={open} value={value} onPick={onChange} onClose={() => setOpen(false)} />
		</div>
	);
}
