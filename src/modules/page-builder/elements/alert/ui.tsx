import { CircleCheck, Info, OctagonAlert, TriangleAlert } from 'lucide-react';
import { cn } from '@/libs/utils';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { ChoiceField } from '@/modules/page-builder/ui/components/editor/choice-field';
import { TextField } from '@/modules/page-builder/ui/components/editor/fields';
import { defineUi } from '../ui-types';

// Spelled out because Tailwind only sees class names that appear literally in the source
const LOOKS = {
	info: { box: 'border-primary/30 bg-primary/10', icon: 'text-primary', mark: Info },
	success: { box: 'border-success/30 bg-success/10', icon: 'text-success', mark: CircleCheck },
	warning: { box: 'border-warning/30 bg-warning/10', icon: 'text-warning', mark: TriangleAlert },
	danger: { box: 'border-destructive/30 bg-destructive/10', icon: 'text-destructive', mark: OctagonAlert },
};

export const alertUi = defineUi('alert', {
	icon: TriangleAlert,
	inline: true,
	body: ({ element, inline }) => {
		const { variant, title, text } = element.content;
		const look = LOOKS[variant];
		const Mark = look.mark;
		if (!inline && !title && !text) return null;

		return (
			<div role="note" className={cn('flex gap-3 rounded-lg border p-4 text-left', look.box)}>
				<Mark className={cn('mt-0.5 size-5 shrink-0', look.icon)} aria-hidden />
				<div className="min-w-0 flex-1">
					{inline ? (
						<>
							<InlineText as="p" single value={title} placeholder="Title (optional)" active={inline.active} onCommit={(value) => inline.onText('title', value)} className="font-semibold" />
							<InlineText as="p" value={text} placeholder="What people should know" active={inline.active} onCommit={(value) => inline.onText('text', value)} className="mt-1 text-sm whitespace-pre-line opacity-90" />
						</>
					) : (
						<>
							{title && <p className="font-semibold">{plain(title)}</p>}
							{text && <p className={cn('text-sm whitespace-pre-line opacity-90', title && 'mt-1')}>{plain(text)}</p>}
						</>
					)}
				</div>
			</div>
		);
	},
	Fields: ({ element, onChange }) => {
		const patch = (content: Partial<typeof element.content>) => onChange({ ...element, content: { ...element.content, ...content } });

		return (
			<>
				<ChoiceField buttons label="Kind" value={element.content.variant} options={[['info', 'Info'], ['success', 'Success'], ['warning', 'Warning'], ['danger', 'Danger']]} onChange={(variant) => patch({ variant: variant as typeof element.content.variant })} />
				<TextField label="Title" value={element.content.title} onChange={(title) => patch({ title })} />
				<TextField label="Text" rows={4} value={element.content.text} onChange={(text) => patch({ text })} />
			</>
		);
	},
});
