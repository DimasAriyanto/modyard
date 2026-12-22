import { Hash } from 'lucide-react';
import { CountUp } from '@/modules/page-builder/ui/components/render/count-up';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';

export const counterUi = defineUi('counter', {
	icon: Hash,
	colored: true,
	inline: true,
	body: ({ element, editing, inline }) => {
		const { value, prefix, suffix, label } = element.content;
		const number = (
			<p className="text-4xl font-bold tracking-tight @2xl:text-5xl">
				{prefix}
				{/* Still on the canvas, where counting up would only get in the way */}
				{editing ? value.toLocaleString('en-US') : <CountUp value={value} />}
				{suffix}
			</p>
		);
		if (inline) {
			return (
				<div>
					{number}
					<InlineText as="p" single value={label} placeholder="What it counts" active={inline.active} onCommit={(text) => inline.onText('label', text)} className="mt-1 opacity-70" />
				</div>
			);
		}

		return (
			<div>
				{number}
				{label && <p className="mt-1 opacity-70">{plain(label)}</p>}
			</div>
		);
	},
	Fields: ({ element, onChange }) => {
		const patch = (content: Partial<typeof element.content>) => onChange({ ...element, content: { ...element.content, ...content } });

		return (
			<>
				<TextField label="Number" hint="Counts up from 0 when it comes into view" value={String(element.content.value)} onChange={(value) => patch({ value: Math.min(Math.max(Math.round(Number(value.replace(/\D/g, '')) || 0), 0), 1_000_000_000) })} />
				<TextField label="Before the number" hint="Such as $" value={element.content.prefix} onChange={(prefix) => patch({ prefix })} />
				<TextField label="After the number" hint="Such as + or %" value={element.content.suffix} onChange={(suffix) => patch({ suffix })} />
				<TextField label="Label" value={element.content.label} onChange={(label) => patch({ label })} />
			</>
		);
	},
});
