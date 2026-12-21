'use client';

import { Columns3, Rows3, WrapText, MoveHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { clearFlowFor, flowFor, hasFlowOverride, setFlowFor, type TFlowSource } from '@/modules/page-builder/ui/flow';
import type { TFlowFields } from '@/modules/page-builder/contracts';
import { ChoiceField, type TChoice } from './choice-field';
import { ITEM_CHOICES, ROW_POSITIONS } from './item-choices';
import type { TViewport } from './canvas';

const FLOWS: TChoice[] = [['stack', 'One under the other', Rows3], ['row', 'Side by side', Columns3]];
const SPACINGS: TChoice[] = [['none', 'None'], ['xs', 'Tiny'], ['sm', 'Small'], ['md', 'Mid'], ['lg', 'Large'], ['xl', 'Huge']];
const WRAPS: TChoice[] = [['wrap', 'Wrap onto the next line', WrapText], ['nowrap', 'Keep on one line', MoveHorizontal]];
const LABELS = { desktop: 'desktop', tablet: 'tablet', mobile: 'mobile' };

/**
 * How a column or a group lays out its elements, for the screen being edited. Tablet and mobile show what they take from the
 * larger screen until they set their own
 */
export function FlowFields<T extends TFlowSource>({ source, device, onChange }: { source: T; device: TViewport; onChange: (next: T) => void }) {
	const flow = flowFor(source, device);
	const set = (changes: TFlowFields) => onChange(setFlowFor(source, device, changes));

	return (
		<>
			<ChoiceField buttons label="Elements" value={flow.flow ?? 'stack'} options={FLOWS} onChange={(v) => set({ flow: v as TFlowFields['flow'] })} />
			{flow.flow === 'row' && (
				<>
					<ChoiceField buttons label="Gap between items" value={flow.spacing ?? 'md'} options={SPACINGS} onChange={(v) => set({ spacing: v as TFlowFields['spacing'] })} />
					<ChoiceField buttons label="Items" value={flow.itemsAlign ?? 'center'} options={ITEM_CHOICES} onChange={(v) => set({ itemsAlign: v as TFlowFields['itemsAlign'] })} />
					<ChoiceField buttons label="Too wide for the screen" value={flow.wrap === false ? 'nowrap' : 'wrap'} options={WRAPS} onChange={(v) => set({ wrap: v === 'wrap' })} />
					<ChoiceField buttons label="Row position" value={flow.justify ?? 'left'} options={ROW_POSITIONS} onChange={(v) => set({ justify: v as TFlowFields['justify'] })} />
				</>
			)}
			{device !== 'desktop' && (
				<div className="text-muted-foreground flex items-center justify-between gap-2 text-xs">
					<span>{hasFlowOverride(source, device) ? `Set for ${LABELS[device]} and smaller screens.` : `Same as the larger screen. A change here is for ${LABELS[device]} and smaller screens.`}</span>
					{hasFlowOverride(source, device) && (
						<Button type="button" variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => onChange(clearFlowFor(source, device))}>
							Reset
						</Button>
					)}
				</div>
			)}
		</>
	);
}
