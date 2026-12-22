'use client';

import { RichTextEditor } from '@/components/ui/rich-text-editor';
import type { TPageElement } from '@/modules/page-builder/contracts';
import { COLUMN_CHOICES } from '@/modules/page-builder/elements/choices';
import { uiOf } from '@/modules/page-builder/elements/ui';
import { useForms } from '@/modules/page-builder/ui/hooks/use-form';
import { ChoiceField } from './choice-field';
import type { TViewport } from './canvas';
import { FlowFields } from './flow-fields';
import { ImageField, ItemsField, SwitchField, TextField } from './fields';

/** Forms are made on the Forms screen; a page only names one */
function FormPicker({ value, onChange }: { value: string; onChange: (formId: string) => void }) {
	const { data, isLoading, isError } = useForms();
	const forms = data?.data ?? [];

	if (isLoading) return <p className="text-sm text-muted-foreground">Loading forms…</p>;
	if (isError) return <p className="text-sm text-destructive">You cannot see the forms, or they failed to load.</p>;
	if (forms.length === 0) return <p className="text-sm text-muted-foreground">No forms yet. Make one under Website, Forms.</p>;

	return (
		<ChoiceField
			label="Form"
			value={value}
			options={forms.map((form) => [form.id, `${form.name} (${form.locale.toUpperCase()})${form.is_active ? '' : ', switched off'}`])}
			onChange={onChange}
		/>
	);
}

interface ElementFieldsProps {
	element: TPageElement;
	onChange: (element: TPageElement) => void;
	/** The screen being edited, for what can differ between screens */
	device?: TViewport;
}

/** The inputs for one element's content */
export function ElementFields({ element, onChange, device = 'desktop' }: ElementFieldsProps) {
	// Each case narrows `element`, so the patch is checked against that type's content
	const patch = <T extends TPageElement>(target: T, content: Partial<T['content']>) =>
		onChange({ ...target, content: { ...target.content, ...content } } as T);

	// An element with its own folder brings its own inputs
	const own = uiOf(element.type);
	if (own) return <own.Fields element={element} onChange={onChange} device={device} />;

	switch (element.type) {
		case 'text':
			// Keyed because the editor reads its content only when it mounts
			return <RichTextEditor key={element.id} content={element.content.html} onChange={(html) => patch(element, { html })} />;
		case 'heading':
			return (
				<>
					<TextField label="Text" value={element.content.text} onChange={(text) => patch(element, { text })} />
					<ChoiceField
						buttons
						label="Level"
						value={String(element.content.level)}
						options={[['1', 'H1'], ['2', 'H2'], ['3', 'H3'], ['4', 'H4']]}
						onChange={(level) => patch(element, { level: Number(level) })}
					/>
				</>
			);
		case 'paragraph':
			return <TextField label="Text" rows={6} value={element.content.text} onChange={(text) => patch(element, { text })} />;
		case 'rich-text':
			// Keyed because the editor reads its content only when it mounts
			return <RichTextEditor key={element.id} content={element.content.html} onChange={(html) => patch(element, { html })} />;
		case 'image':
			return (
				<>
					<ImageField value={element.content.url} onChange={(url) => patch(element, { url })} />
					<TextField label="Description for screen readers" value={element.content.alt} onChange={(alt) => patch(element, { alt })} />
					<TextField label="Caption" value={element.content.caption} onChange={(caption) => patch(element, { caption })} />
					<TextField label="Link" value={element.content.link} onChange={(link) => patch(element, { link })} />
				</>
			);
		case 'table':
			return (
				<>
					<TextField
						label="Rows"
						rows={8}
						hint="One row per line, cells separated by |"
						value={element.content.rows.map((row) => row.join('|')).join('\n')}
						onChange={(value) => patch(element, { rows: value.split('\n').map((line) => line.split('|')) })}
					/>
					<SwitchField label="First row is a heading" checked={element.content.header} onChange={(header) => patch(element, { header })} />
					<TextField label="Caption" value={element.content.caption} onChange={(caption) => patch(element, { caption })} />
				</>
			);
		case 'card-grid':
			return (
				<>
					<ChoiceField buttons label="Columns" value={String(element.content.columns)} options={COLUMN_CHOICES} onChange={(v) => patch(element, { columns: Number(v) })} />
					<ItemsField
						noun="card"
						items={element.content.items}
						fields={[
							{ key: 'imageUrl', label: 'Image', kind: 'image' },
							{ key: 'title', label: 'Title' },
							{ key: 'text', label: 'Text', kind: 'textarea' },
							{ key: 'linkUrl', label: 'Link' },
							{ key: 'linkLabel', label: 'Link label' },
						]}
						blank={{ imageUrl: '', title: '', text: '', linkUrl: '', linkLabel: '' }}
						max={50}
						onChange={(items) => patch(element, { items })}
					/>
				</>
			);
		case 'form':
			return <FormPicker value={element.content.form_id} onChange={(form_id) => patch(element, { form_id })} />;
		case 'group':
			return (
				<>
					<FlowFields source={element.content} device={device} onChange={(content) => onChange({ ...element, content })} />
					<p className="text-sm text-muted-foreground">Click an element, then drag it onto this group, or select the group and add elements to put them inside.</p>
				</>
			);
	}
}
