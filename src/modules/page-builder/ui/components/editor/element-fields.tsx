'use client';

import { useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/icon';
import { RichTextEditor } from '@/components/ui/rich-text-editor';
import { SOCIAL_NETWORKS, type TPageElement } from '@/modules/page-builder/contracts';
import { useForms } from '@/modules/page-builder/ui/hooks/use-form';
import { ChoiceField } from './choice-field';
import type { TViewport } from './canvas';
import { FlowFields } from './flow-fields';
import { ImageField, ItemsField, SwitchField, TextField } from './fields';
import { IconDialog } from './icon-dialog';
import { SOCIAL_NAMES } from '@/modules/page-builder/ui/components/render/social-glyphs';

const COLUMN_CHOICES: [string, string][] = [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']];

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
		case 'button':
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
		case 'list':
			return (
				<>
					<TextField
						label="Items, one per line"
						rows={6}
						value={element.content.items.join('\n')}
						onChange={(value) => patch(element, { items: value.split('\n') })}
					/>
					<SwitchField label="Numbered" checked={element.content.ordered} onChange={(ordered) => patch(element, { ordered })} />
				</>
			);
		case 'quote':
			return (
				<>
					<TextField label="Quote" rows={4} value={element.content.text} onChange={(text) => patch(element, { text })} />
					<TextField label="Author" value={element.content.author} onChange={(author) => patch(element, { author })} />
				</>
			);
		case 'video':
			return <TextField label="YouTube, Vimeo or video file address" value={element.content.url} onChange={(url) => patch(element, { url })} />;
		case 'accordion':
			return (
				<ItemsField
					noun="item"
					items={element.content.items}
					fields={[{ key: 'title', label: 'Title' }, { key: 'text', label: 'Content', kind: 'textarea' }]}
					blank={{ title: '', text: '' }}
					max={50}
					onChange={(items) => patch(element, { items })}
				/>
			);
		case 'badge':
			return <TextField label="Text" value={element.content.text} onChange={(text) => patch(element, { text })} />;
		case 'icon':
			return (
				<>
					<IconPicker value={element.content.name} onChange={(name) => patch(element, { name })} />
					<TextField label="Link address" hint="Optional. Makes the icon a link" value={element.content.link} onChange={(link) => patch(element, { link })} />
				</>
			);
		case 'social': {
			const { items } = element.content;
			const set = (next: typeof items) => patch(element, { items: next });
			const move = (index: number) => set(items.map((item, at) => (at === index ? items[index - 1] : at === index - 1 ? items[index] : item)));

			return (
				<div className="grid gap-3">
					{items.map((item, index) => (
						<fieldset key={index} className="grid gap-2 rounded-md border p-2">
							<div className="flex items-center gap-1">
								<legend className="text-sm font-medium">Link {index + 1}</legend>
								<Button variant="ghost" size="sm" className="ml-auto h-7 w-7 p-0" disabled={index === 0} onClick={() => move(index)} aria-label={`Move link ${index + 1} up`}>
									<ArrowUp className="size-4" />
								</Button>
								<Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" onClick={() => set(items.filter((_, at) => at !== index))} aria-label={`Remove link ${index + 1}`}>
									<Trash2 className="size-4" />
								</Button>
							</div>
							<ChoiceField label="Network" value={item.network} options={SOCIAL_NETWORKS.map((network) => [network, SOCIAL_NAMES[network]])} onChange={(network) => set(items.map((other, at) => (at === index ? { ...other, network: network as typeof item.network } : other)))} />
							<TextField label="Address" hint={item.network === 'email' ? 'Such as mailto:hello@example.com' : 'The full address of the profile'} value={item.url} onChange={(url) => set(items.map((other, at) => (at === index ? { ...other, url } : other)))} />
						</fieldset>
					))}
					<Button variant="outline" size="sm" disabled={items.length >= 12} onClick={() => set([...items, { network: 'website', url: '' }])}>
						<Plus className="mr-1 size-4" />
						Add link
					</Button>
				</div>
			);
		}
		case 'counter':
			return (
				<>
					<TextField label="Number" hint="Counts up from 0 when it comes into view" value={String(element.content.value)} onChange={(value) => patch(element, { value: Math.min(Math.max(Math.round(Number(value.replace(/\D/g, '')) || 0), 0), 1_000_000_000) })} />
					<TextField label="Before the number" hint="Such as $" value={element.content.prefix} onChange={(prefix) => patch(element, { prefix })} />
					<TextField label="After the number" hint="Such as + or %" value={element.content.suffix} onChange={(suffix) => patch(element, { suffix })} />
					<TextField label="Label" value={element.content.label} onChange={(label) => patch(element, { label })} />
				</>
			);
		case 'alert':
			return (
				<>
					<ChoiceField buttons label="Kind" value={element.content.variant} options={[['info', 'Info'], ['success', 'Success'], ['warning', 'Warning'], ['danger', 'Danger']]} onChange={(variant) => patch(element, { variant: variant as typeof element.content.variant })} />
					<TextField label="Title" value={element.content.title} onChange={(title) => patch(element, { title })} />
					<TextField label="Text" rows={4} value={element.content.text} onChange={(text) => patch(element, { text })} />
				</>
			);
		case 'progress':
			return (
				<>
					<TextField label="Label" value={element.content.label} onChange={(label) => patch(element, { label })} />
					<TextField label="Percent" hint="0 to 100" value={String(element.content.value)} onChange={(value) => patch(element, { value: Math.min(Math.max(Math.round(Number(value.replace(/\D/g, '')) || 0), 0), 100) })} />
					<SwitchField label="Show the percent" checked={element.content.showValue} onChange={(showValue) => patch(element, { showValue })} />
				</>
			);
		case 'preformatted':
			return <TextField label="Text, shown exactly as typed" rows={10} value={element.content.text} onChange={(text) => patch(element, { text })} />;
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
		case 'info-grid':
			return (
				<>
					<ChoiceField buttons label="Columns" value={String(element.content.columns)} options={COLUMN_CHOICES} onChange={(v) => patch(element, { columns: Number(v) })} />
					<ItemsField
						noun="entry"
						items={element.content.items}
						fields={[{ key: 'label', label: 'Label' }, { key: 'value', label: 'Value' }]}
						blank={{ label: '', value: '' }}
						max={50}
						onChange={(items) => patch(element, { items })}
					/>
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
		case 'pipeline':
			return (
				<>
					<ChoiceField
						buttons
						label="Direction"
						value={element.content.direction}
						options={[['horizontal', 'Side by side', ArrowRight], ['vertical', 'Top to bottom', ArrowDown]]}
						onChange={(direction) => patch(element, { direction: direction as 'horizontal' | 'vertical' })}
					/>
					<ItemsField
						noun="step"
						items={element.content.items}
						fields={[{ key: 'title', label: 'Title' }, { key: 'text', label: 'Text', kind: 'textarea' }]}
						blank={{ title: '', text: '' }}
						max={50}
						onChange={(items) => patch(element, { items })}
					/>
				</>
			);
		case 'testimonials':
			return (
				<ItemsField
					noun="testimonial"
					items={element.content.items}
					fields={[
						{ key: 'quote', label: 'Quote', kind: 'textarea' },
						{ key: 'name', label: 'Name' },
						{ key: 'role', label: 'Role' },
						{ key: 'imageUrl', label: 'Photo', kind: 'image' },
					]}
					blank={{ quote: '', name: '', role: '', imageUrl: '' }}
					max={50}
					onChange={(items) => patch(element, { items })}
				/>
			);
		case 'image-collage':
			return (
				<ItemsField
					noun="image"
					items={element.content.items}
					fields={[{ key: 'url', label: 'Image', kind: 'image' }, { key: 'alt', label: 'Description' }]}
					blank={{ url: '', alt: '' }}
					max={8}
					onChange={(items) => patch(element, { items })}
				/>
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
		case 'table-of-contents':
			return (
				<>
					<TextField label="Title" value={element.content.title} onChange={(title) => patch(element, { title })} />
					<p className="text-sm text-muted-foreground">Lists the page&apos;s headings of level 2 and below.</p>
				</>
			);
	}
}
