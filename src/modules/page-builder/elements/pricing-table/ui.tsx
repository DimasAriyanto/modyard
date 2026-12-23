import { Check, Tags } from 'lucide-react';
import { cn } from '@/libs/utils';
import { plain } from '@/modules/page-builder/ui/components/render/plain-text';
import { InlineText } from '@/modules/page-builder/ui/components/render/inline-text';
import { AddItem, ItemTools, focusOf } from '@/modules/page-builder/ui/components/render/item-controls';
import { ButtonLink, GRID_COLUMNS } from '@/modules/page-builder/ui/components/render/parts';
import { defineUi } from '../ui-types';
import { PricingFields } from './pricing-fields';

export const pricingTableUi = defineUi('pricing-table', {
	icon: Tags,
	inline: true,
	body: ({ element, inline }) => {
		const plans = inline ? element.content.items : element.content.items.filter((plan) => plan.name.trim() || plan.price.trim());
		if (!plans.length) return null;

		return (
			<>
				<div className={cn('grid grid-cols-1 items-stretch gap-4 text-left', GRID_COLUMNS[element.content.columns])}>
					{plans.map((plan, index) => {
						const edit = (field: string) => (value: string) => inline?.onText(`items.${index}.${field}`, value);
						return (
							<div key={index} className={cn('relative flex flex-col gap-4 rounded-lg border p-6', plan.highlighted ? 'border-primary ring-primary/30 ring-2' : 'border-current/15')}>
								{inline && <ItemTools controls={inline.items} index={index} />}
								{plan.badge && <span className="bg-primary text-primary-foreground absolute -top-3 left-6 rounded-full px-3 py-0.5 text-xs font-medium">{plain(plan.badge)}</span>}
								<div>
									{inline ? (
										<InlineText as="p" single value={plan.name} placeholder="Plan name" {...focusOf(inline.items, index)} active={inline.active} onCommit={edit('name')} className="font-semibold" />
									) : (
										<p className="font-semibold">{plain(plan.name)}</p>
									)}
									<p className="mt-2 flex items-baseline gap-1">
										{inline ? (
											<>
												<InlineText as="span" single value={plan.price} placeholder="Price" active={inline.active} onCommit={edit('price')} className="text-3xl font-bold" />
												<InlineText as="span" single value={plan.period} placeholder="Period" active={inline.active} onCommit={edit('period')} className="text-sm opacity-70" />
											</>
										) : (
											<>
												<span className="text-3xl font-bold">{plain(plan.price)}</span>
												{plan.period && <span className="text-sm opacity-70">{plain(plan.period)}</span>}
											</>
										)}
									</p>
									{plan.text && <p className="mt-2 text-sm opacity-80">{plain(plan.text)}</p>}
								</div>
								<ul className="flex-1 space-y-2 text-sm">
									{plan.features.map((feature, at) => (
										<li key={at} className="flex gap-2">
											<Check className="text-primary mt-0.5 size-4 shrink-0" aria-hidden />
											<span>{plain(feature)}</span>
										</li>
									))}
								</ul>
								{plan.buttonLabel && (
									<div>
										<ButtonLink label={plan.buttonLabel} url={plan.buttonUrl} variant={plan.highlighted ? 'primary' : 'outline'}>
											{inline ? plan.buttonLabel : undefined}
										</ButtonLink>
									</div>
								)}
							</div>
						);
					})}
				</div>
				<AddItem controls={inline?.items} label="Add plan" />
			</>
		);
	},
	Fields: (props) => <PricingFields {...props} />,
});
