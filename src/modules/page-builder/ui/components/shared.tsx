'use client';

import { Loader2 } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CONTENT_LOCALES, type TContentLocale } from '@/contracts';

export const LOCALE_LABELS: Record<TContentLocale, string> = { id: 'Indonesia', en: 'English' };

export function LocaleField({ value, onChange, disabled }: { value: string; onChange: (locale: TContentLocale) => void; disabled?: boolean }) {
	return (
		<div className="grid gap-2">
			<Label htmlFor="locale">Language</Label>
			<Select value={value} onValueChange={(locale) => onChange(locale as TContentLocale)} disabled={disabled}>
				<SelectTrigger id="locale">
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{CONTENT_LOCALES.map((locale) => (
						<SelectItem key={locale} value={locale}>{LOCALE_LABELS[locale]}</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	);
}

interface DeleteDialogProps {
	title: string;
	/** What is about to be removed; `null` keeps the dialog closed */
	target: string | null;
	description: string;
	busy: boolean;
	onClose: () => void;
	onConfirm: () => void;
}

export function DeleteDialog({ title, target, description, busy, onClose, onConfirm }: DeleteDialogProps) {
	return (
		<AlertDialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{title}</AlertDialogTitle>
					<AlertDialogDescription>
						&quot;{target}&quot;: {description}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
					<AlertDialogAction
						disabled={busy}
						className="bg-destructive hover:bg-destructive/90"
						onClick={(event) => {
							// Stays open until the request has finished
							event.preventDefault();
							onConfirm();
						}}
					>
						{busy && <Loader2 className="mr-1 size-4 animate-spin" />}
						Delete
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}

/**
 * Offered when the address of something already public is being changed: the old address can lead to the new one,
 * so links and search results that still use it keep working
 */
export function RedirectField({ checked, onChange, disabled }: { checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean }) {
	return (
		<div className="flex items-center justify-between gap-4 rounded-md border p-3">
			<div className="grid gap-0.5">
				<Label htmlFor="create_redirect">Redirect the old address</Label>
				<p className="text-xs text-muted-foreground">Visitors who open the old address are sent to the new one.</p>
			</div>
			<Switch id="create_redirect" checked={checked} onCheckedChange={onChange} disabled={disabled} />
		</div>
	);
}
