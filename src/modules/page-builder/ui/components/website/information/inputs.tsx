'use client';

import { useId } from 'react';
import { type LucideIcon } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/libs/utils';

type TTextProps = {
	label: string;
	value: string;
	onChange: (value: string) => void;
	disabled?: boolean;
	placeholder?: string;
	error?: string;
	className?: string;
};

function Wrapper({ id, label, error, className, children }: { id: string; label: string; error?: string; className?: string; children: React.ReactNode }) {
	return (
		<div className={cn('grid content-start gap-2', className)}>
			<Label htmlFor={id}>{label}</Label>
			{children}
			{error && <p className="text-destructive text-xs">{error}</p>}
		</div>
	);
}

export function IconInput({ icon: Icon, label, value, onChange, error, className, ...props }: TTextProps & { icon: LucideIcon; type?: string; inputMode?: 'numeric' }) {
	const id = useId();

	return (
		<Wrapper id={id} label={label} error={error} className={className}>
			<div className="relative">
				<Icon className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
				<Input id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} className="pl-9" {...props} />
			</div>
		</Wrapper>
	);
}

/** A phone number with its extension beside it */
export function PhoneInput({ icon: Icon, label, value, onChange, extension, onExtensionChange, disabled, extensionDisabled, placeholder }: TTextProps & { icon: LucideIcon; extension: string; onExtensionChange: (value: string) => void; extensionDisabled?: boolean }) {
	const id = useId();

	return (
		<Wrapper id={id} label={label}>
			<div className="flex gap-2">
				<div className="relative min-w-0 flex-1">
					<Icon className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
					<Input id={id} type="tel" value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} placeholder={placeholder ?? 'Phone number'} className="pl-9" />
				</div>
				<Input aria-label={`${label} extension`} value={extension} onChange={(e) => onExtensionChange(e.target.value)} disabled={extensionDisabled} placeholder="Ext." maxLength={10} className="w-24 shrink-0" />
			</div>
		</Wrapper>
	);
}

export function AreaInput({ label, value, onChange, error, className, rows = 3, ...props }: TTextProps & { rows?: number }) {
	const id = useId();

	return (
		<Wrapper id={id} label={label} error={error} className={className}>
			<Textarea id={id} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} {...props} />
		</Wrapper>
	);
}
