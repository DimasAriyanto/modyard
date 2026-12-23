'use client';

import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { COLUMN_CHOICES } from '@/modules/page-builder/elements/choices';
import { ChoiceField } from '@/modules/page-builder/ui/components/editor/choice-field';
import { SwitchField, TextField } from '@/modules/page-builder/ui/components/editor/fields';
import type { TFieldsProps } from '../ui-types';
import { patchOf } from '../patch';
import { MAX_PLAN_FEATURES, MAX_PLANS } from './content';

type TPlan = TFieldsProps<'pricing-table'>['element']['content']['items'][number];
const BLANK_PLAN: TPlan = { name: '', price: '', period: '', text: '', features: [], buttonLabel: '', buttonUrl: '' };

export function PricingFields({ element, onChange }: TFieldsProps<'pricing-table'>) {
	const patch = patchOf(onChange);
	const plans = element.content.items;
	const setPlans = (items: TPlan[]) => patch(element, { items });
	const setPlan = (index: number, change: Partial<TPlan>) => setPlans(plans.map((plan, i) => (i === index ? { ...plan, ...change } : plan)));
	const move = (index: number, offset: -1 | 1) => {
		const next = [...plans];
		[next[index], next[index + offset]] = [next[index + offset], next[index]];
		setPlans(next);
	};

	return (
		<>
			<ChoiceField buttons label="Columns" value={String(element.content.columns)} options={COLUMN_CHOICES} onChange={(value) => patch(element, { columns: Number(value) })} />
			{plans.map((plan, index) => (
				<fieldset key={index} className="grid gap-2 rounded-md border p-2">
					<div className="flex items-center gap-1">
						<legend className="text-sm font-medium">Plan {index + 1}</legend>
						<Button variant="ghost" size="sm" className="ml-auto h-7 w-7 p-0" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Move plan ${index + 1} up`}>
							<ArrowUp className="size-4" />
						</Button>
						<Button variant="ghost" size="sm" className="h-7 w-7 p-0" disabled={index === plans.length - 1} onClick={() => move(index, 1)} aria-label={`Move plan ${index + 1} down`}>
							<ArrowDown className="size-4" />
						</Button>
						<Button variant="ghost" size="sm" className="text-destructive h-7 w-7 p-0" onClick={() => setPlans(plans.filter((_, i) => i !== index))} aria-label={`Remove plan ${index + 1}`}>
							<Trash2 className="size-4" />
						</Button>
					</div>
					<TextField label="Name" value={plan.name} onChange={(name) => setPlan(index, { name })} />
					<TextField label="Price" value={plan.price} onChange={(price) => setPlan(index, { price })} />
					<TextField label="Period" value={plan.period} onChange={(period) => setPlan(index, { period })} />
					<TextField label="Short text" rows={2} value={plan.text} onChange={(text) => setPlan(index, { text })} />
					<TextField
						label={`Features, one per line (up to ${MAX_PLAN_FEATURES})`}
						rows={5}
						value={plan.features.join('\n')}
						onChange={(value) => setPlan(index, { features: value.split('\n').slice(0, MAX_PLAN_FEATURES) })}
					/>
					<TextField label="Button label" value={plan.buttonLabel} onChange={(buttonLabel) => setPlan(index, { buttonLabel })} />
					<TextField label="Button link" value={plan.buttonUrl} onChange={(buttonUrl) => setPlan(index, { buttonUrl })} />
					<SwitchField label="Stand out" checked={plan.highlighted ?? false} onChange={(highlighted) => setPlan(index, { highlighted })} />
					<TextField label="Badge" value={plan.badge ?? ''} onChange={(badge) => setPlan(index, { badge })} />
				</fieldset>
			))}
			<Button variant="outline" size="sm" disabled={plans.length >= MAX_PLANS} onClick={() => setPlans([...plans, { ...BLANK_PLAN }])}>
				<Plus className="mr-1 size-4" />
				Add plan
			</Button>
		</>
	);
}
