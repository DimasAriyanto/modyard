'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { menuItemSchema, MENU_LINK_TYPES, type TMenuItem, type TMenuLinkType } from '@/modules/page-builder/site-contracts';
import { useMenuReferences } from '@/modules/page-builder/ui/hooks/use-site';

export const LINK_TYPE_LABELS: Record<TMenuLinkType, string> = {
	heading: 'Submenu title',
	page: 'Page',
	post: 'Post',
	category: 'Category',
	custom: 'Custom link',
};

interface MenuItemFormProps {
	item: TMenuItem;
	isNew: boolean;
	locale: string;
	/** Only top level items choose how their submenu opens */
	isTopLevel: boolean;
	onSave: (item: TMenuItem) => void;
	onClose: () => void;
}

export function MenuItemForm({ item, isNew, locale, isTopLevel, onSave, onClose }: MenuItemFormProps) {
	const [values, setValues] = useState(item);
	const [error, setError] = useState('');
	const referenceType = values.link_type === 'page' || values.link_type === 'post' || values.link_type === 'category' ? values.link_type : null;
	const { data } = useMenuReferences(referenceType, locale);
	const references = data?.data ?? [];

	const set = <K extends keyof TMenuItem>(key: K, value: TMenuItem[K]) => {
		setValues((prev) => ({ ...prev, [key]: value }));
		setError('');
	};

	const submit = (event: React.FormEvent) => {
		event.preventDefault();
		const parsed = menuItemSchema.safeParse({ ...values, children: [] });
		if (!parsed.success) return setError(parsed.error.issues[0].message);

		onSave({ ...values, title: values.title.trim() });
	};

	return (
		<Dialog open onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg" aria-describedby={undefined}>
				<DialogHeader>
					<DialogTitle>{isNew ? 'Add menu item' : 'Edit menu item'}</DialogTitle>
				</DialogHeader>
				<form onSubmit={submit} noValidate className="grid gap-4">
					<div className="grid gap-2">
						<Label htmlFor="link_type">Links to</Label>
						<Select value={values.link_type} onValueChange={(type) => setValues((prev) => ({ ...prev, link_type: type as TMenuLinkType, target_id: null }))}>
							<SelectTrigger id="link_type">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{MENU_LINK_TYPES.map((type) => (
									<SelectItem key={type} value={type}>{LINK_TYPE_LABELS[type]}</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					{referenceType && (
						<div className="grid gap-2">
							<Label htmlFor="target">{LINK_TYPE_LABELS[referenceType]}</Label>
							<Select
								value={values.target_id ?? ''}
								onValueChange={(id) => {
									const reference = references.find((entry) => entry.id === id);
									setValues((prev) => ({ ...prev, target_id: id, title: prev.title || (reference?.title ?? '') }));
									setError('');
								}}
							>
								<SelectTrigger id="target">
									<SelectValue placeholder={references.length ? 'Choose' : 'Nothing in this language yet'} />
								</SelectTrigger>
								<SelectContent>
									{references.map((reference) => (
										<SelectItem key={reference.id} value={reference.id}>{`${reference.title} (${reference.url})`}</SelectItem>
									))}
								</SelectContent>
							</Select>
							<p className="text-muted-foreground text-xs">An item pointing at something unpublished stays hidden until it is published.</p>
						</div>
					)}
					{values.link_type === 'custom' && (
						<div className="grid gap-2">
							<Label htmlFor="url">Address</Label>
							<Input id="url" placeholder="/contact or https://example.com" value={values.url} onChange={(e) => set('url', e.target.value)} />
						</div>
					)}
					<div className="grid gap-2">
						<Label htmlFor="title">Label</Label>
						<Input id="title" value={values.title} onChange={(e) => set('title', e.target.value)} />
					</div>
					<div className="grid gap-2">
						<Label htmlFor="description">Description</Label>
						<Input id="description" value={values.description} onChange={(e) => set('description', e.target.value)} />
						<p className="text-muted-foreground text-xs">Shown in mega menus.</p>
					</div>
					{isTopLevel && (
						<div className="grid gap-2">
							<Label htmlFor="submenu">Submenu opens as</Label>
							<Select value={values.submenu} onValueChange={(submenu) => set('submenu', submenu as TMenuItem['submenu'])}>
								<SelectTrigger id="submenu">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="dropdown">Dropdown</SelectItem>
									<SelectItem value="mega">Mega menu</SelectItem>
								</SelectContent>
							</Select>
						</div>
					)}
					<div className="flex items-center justify-between gap-4">
						<Label htmlFor="new_tab">Open in a new tab</Label>
						<Switch id="new_tab" checked={values.new_tab} onCheckedChange={(checked) => set('new_tab', checked)} />
					</div>
					<div className="flex items-center justify-between gap-4">
						<Label htmlFor="visible">Visible</Label>
						<Switch id="visible" checked={values.visible} onCheckedChange={(checked) => set('visible', checked)} />
					</div>
					{error && <p className="text-sm text-destructive">{error}</p>}
					<DialogFooter>
						<Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
						<Button type="submit">{isNew ? 'Add' : 'Apply'}</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
