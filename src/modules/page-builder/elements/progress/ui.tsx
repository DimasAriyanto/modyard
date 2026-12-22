import { ChartNoAxesGantt } from 'lucide-react';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { SwitchField, TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';

export const progressUi = defineUi('progress', {
	icon: ChartNoAxesGantt,
	inline: true,
	body: ({ element, inline }) => {
		const { label, value, showValue } = element.content;
		if (!inline && !label && !showValue) return null;

		return (
			<div className="text-left">
				<div className="mb-1 flex items-baseline justify-between gap-3 text-sm font-medium">
					{inline ? (
						<InlineText as="span" single value={label} placeholder="What it measures" active={inline.active} onCommit={(text) => inline.onText('label', text)} className="min-w-0 flex-1" />
					) : (
						<span className="min-w-0 flex-1">{plain(label)}</span>
					)}
					{showValue && <span className="opacity-70">{value}%</span>}
				</div>
				<div role="progressbar" aria-label={label || 'Progress'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} className="h-2.5 overflow-hidden rounded-full bg-current/15">
					<div className="h-full rounded-full bg-primary" style={{ width: `${value}%` }} />
				</div>
			</div>
		);
	},
	Fields: ({ element, onChange }) => {
		const patch = (content: Partial<typeof element.content>) => onChange({ ...element, content: { ...element.content, ...content } });

		return (
			<>
				<TextField label="Label" value={element.content.label} onChange={(label) => patch({ label })} />
				<TextField label="Percent" hint="0 to 100" value={String(element.content.value)} onChange={(value) => patch({ value: Math.min(Math.max(Math.round(Number(value.replace(/\D/g, '')) || 0), 0), 100) })} />
				<SwitchField label="Show the percent" checked={element.content.showValue} onChange={(showValue) => patch({ showValue })} />
			</>
		);
	},
});
