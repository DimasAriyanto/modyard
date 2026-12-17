'use client';

/** A form as visitors use it. Its messages are in the form's language, not the app's */
import { useEffect, useId, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { TurnstileWidget } from '@/components/ui/turnstile';
import { checkAnswers, type TFieldError, type TPublicForm } from '@/modules/page-builder/form-contracts';
import { submitForm } from '@/modules/page-builder/ui/apis/form.api';
import en from '../../../../../../messages/en.json';
import id from '../../../../../../messages/id.json';

const MESSAGES = { en: en.forms, id: id.forms };
const INPUT_TYPES = { text: 'text', email: 'email', phone: 'tel', number: 'number', date: 'date' } as const;

export function FormView({ form, preview }: { form: TPublicForm; preview?: boolean }) {
	const prefix = useId();
	const text = MESSAGES[form.locale];
	const [values, setValues] = useState<Record<string, string | boolean>>({});
	const [errors, setErrors] = useState<Record<string, TFieldError>>({});
	const [website, setWebsite] = useState('');
	const [state, setState] = useState<'filling' | 'sending' | 'sent' | 'failed'>('filling');
	const token = useRef('');
	const widget = useRef<{ reset: () => void } | null>(null);

	// The item a visitor came from. Read after the page loads, so server and browser start with the same markup
	useEffect(() => {
		if (preview) return;
		const item = new URLSearchParams(window.location.search).get('item')?.trim().slice(0, 150);
		if (!item) return;

		const filled = Object.fromEntries(
			form.fields.filter((field) => field.prefill === 'item' && (field.type !== 'select' || field.options.includes(item))).map((field) => [field.id, item]),
		);
		// eslint-disable-next-line react-hooks/set-state-in-effect -- the address is only known in the browser
		if (Object.keys(filled).length > 0) setValues((previous) => ({ ...filled, ...previous }));
	}, [form.fields, preview]);

	if (state === 'sent') return <p className="rounded-md border p-4 text-center" role="status">{form.success_message}</p>;

	const set = (field: string, value: string | boolean) => {
		setValues((previous) => ({ ...previous, [field]: value }));
		setErrors((previous) => Object.fromEntries(Object.entries(previous).filter(([key]) => key !== field)));
	};

	const submit = async (event: React.FormEvent) => {
		event.preventDefault();
		if (preview) return;

		const checked = checkAnswers(form.fields, values);
		setErrors(checked.errors);
		if (Object.keys(checked.errors).length > 0) return;

		setState('sending');
		try {
			await submitForm(form.id, { answers: values, website, page: window.location.pathname, cf_turnstile_token: token.current || undefined });
			setState('sent');
		} catch {
			widget.current?.reset();
			token.current = '';
			setState('failed');
		}
	};

	return (
		<form onSubmit={submit} noValidate className="grid gap-4 text-left">
			{form.fields.map((field) => {
				const inputId = `${prefix}-${field.id}`;
				const value = String(values[field.id] ?? '');
				const invalid = !!errors[field.id];
				const label = (
					<>
						{field.label}
						{field.required && <span aria-hidden="true"> *</span>}
					</>
				);

				return (
					<div key={field.id} className="grid gap-2">
						{field.type === 'checkbox' ? (
							<Label className="flex items-center gap-2">
								<Checkbox checked={values[field.id] === true} onCheckedChange={(checked) => set(field.id, checked === true)} aria-invalid={invalid} />
								<span>{label}</span>
							</Label>
						) : field.type === 'radio' ? (
							<>
								<p className="text-sm font-medium" id={inputId}>{label}</p>
								<RadioGroup value={value} onValueChange={(next) => set(field.id, next)} aria-labelledby={inputId}>
									{field.options.map((option) => (
										<Label key={option} className="flex items-center gap-2 font-normal">
											<RadioGroupItem value={option} />
											{option}
										</Label>
									))}
								</RadioGroup>
							</>
						) : (
							<>
								<Label htmlFor={inputId}>{label}</Label>
								{field.type === 'textarea' ? (
									<Textarea id={inputId} rows={5} value={value} onChange={(e) => set(field.id, e.target.value)} aria-invalid={invalid} />
								) : field.type === 'select' ? (
									<Select value={value} onValueChange={(next) => next && set(field.id, next)}>
										<SelectTrigger id={inputId} className="w-full" aria-invalid={invalid}>
											<SelectValue placeholder={text.choose} />
										</SelectTrigger>
										<SelectContent>
											{field.options.map((option) => (
												<SelectItem key={option} value={option}>{option}</SelectItem>
											))}
										</SelectContent>
									</Select>
								) : (
									<Input id={inputId} type={INPUT_TYPES[field.type]} value={value} onChange={(e) => set(field.id, e.target.value)} aria-invalid={invalid} />
								)}
							</>
						)}
						{invalid && <p className="text-sm text-destructive">{text[errors[field.id]]}</p>}
					</div>
				);
			})}
			{/* People never see this; bots that fill every input give themselves away */}
			<Input name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
			{!preview && <TurnstileWidget widgetRef={widget} onVerify={(next) => (token.current = next)} onExpire={() => (token.current = '')} />}
			{state === 'failed' && <p className="text-sm text-destructive" role="alert">{text.failed}</p>}
			<Button type="submit" disabled={state === 'sending'} className="justify-self-start">
				{state === 'sending' && <Loader2 className="size-4 mr-1.5 animate-spin" />}
				{form.submit_label}
			</Button>
		</form>
	);
}
