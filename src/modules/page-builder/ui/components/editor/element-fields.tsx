'use client';

import type { TPageElement } from '@/modules/page-builder/contracts';
import { uiOf } from '@/modules/page-builder/elements/ui';
import type { TViewport } from './canvas';
import { FlowFields } from './flow-fields';

interface ElementFieldsProps {
	element: TPageElement;
	onChange: (element: TPageElement) => void;
	/** The screen being edited, for what can differ between screens */
	device?: TViewport;
}

/** The inputs for one element's content */
export function ElementFields({ element, onChange, device = 'desktop' }: ElementFieldsProps) {
	// An element with its own folder brings its own inputs
	const own = uiOf(element.type);
	if (own) return <own.Fields element={element} onChange={onChange} device={device} />;

	// Only a group is left: it holds other elements, so it is not defined in a folder of its own
	if (element.type !== 'group') return null;

	return (
		<>
			<FlowFields source={element.content} device={device} onChange={(content) => onChange({ ...element, content })} />
			<p className="text-sm text-muted-foreground">Click an element, then drag it onto this group, or select the group and add elements to put them inside.</p>
		</>
	);
}
