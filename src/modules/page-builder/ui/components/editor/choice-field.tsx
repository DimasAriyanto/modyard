'use client';

import { useId } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

/** Value and name, and optionally an icon that stands for it when the choices are shown as buttons */
export type TChoice = [value: string, name: string, icon?: LucideIcon];

interface ChoiceFieldProps {
	label: string;
	value: string;
	options: TChoice[];
	onChange: (value: string) => void;
	/** A few choices are shown as buttons, one click each; many stay in a list. Buttons show the icon of a choice, or its name when it has none */
	buttons?: boolean;
	/** Shown under a list that has nothing to choose from yet, saying what to do about it */
	empty?: string;
}

/** A list longer than this gets a search box */
const SEARCH_FROM = 8;

/** One choice out of several: buttons for a few, a list for many */
export function ChoiceField({ label, value, options, onChange, buttons = false, empty }: ChoiceFieldProps) {
	const id = useId();

	if (buttons) {
		return (
			<div className="grid gap-1.5">
				<Label id={id}>{label}</Label>
				<TooltipProvider>
					<ToggleGroup type="single" value={value} aria-labelledby={id} onValueChange={(next) => next && onChange(next)}>
						{options.map(([option, text, Icon]) => (
							<Tooltip key={option}>
								<TooltipTrigger asChild>
									<ToggleGroupItem value={option} aria-label={text}>
										{Icon ? <Icon /> : <span className="truncate">{text}</span>}
									</ToggleGroupItem>
								</TooltipTrigger>
								<TooltipContent>{text}</TooltipContent>
							</Tooltip>
						))}
					</ToggleGroup>
				</TooltipProvider>
			</div>
		);
	}

	const note = empty && <p className="text-muted-foreground text-xs">{empty}</p>;

	if (options.length > SEARCH_FROM) {
		return (
			<div className="grid gap-1.5">
				<Label htmlFor={id}>{label}</Label>
				<SearchableSelect options={options.map(([option, text]) => ({ value: option, label: text }))} value={value} onValueChange={onChange} searchPlaceholder="Search" className="h-9" />
				{note}
			</div>
		);
	}

	return (
		<div className="grid gap-1.5">
			<Label htmlFor={id}>{label}</Label>
			<Select value={value} onValueChange={onChange}>
				<SelectTrigger id={id}>
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{options.map(([option, text]) => (
						<SelectItem key={option} value={option}>{text}</SelectItem>
					))}
				</SelectContent>
			</Select>
			{note}
		</div>
	);
}
