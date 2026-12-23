'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQueryState } from 'nuqs';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronDown, EyeOff, GripVertical, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { toastMutationError } from '@/libs/toast';
import { cn } from '@/libs/utils';
import { EmptyState } from '@/components/ui/empty-state';
import { menuItemsSchema, type TMenuGroup, type TMenuItem } from '@/modules/page-builder/site-contracts';
import * as siteApi from '@/modules/page-builder/ui/apis/site.api';
import { useCan, useContentMutation } from '@/modules/page-builder/ui/hooks/use-content';
import { useMenuGroups, useMenuProblems } from '@/modules/page-builder/ui/hooks/use-site';
import { createMenuItem, findItem, moveItem, removeItem, stepItem, updateItem, type TDropPosition, type TMenuStep } from '@/modules/page-builder/ui/menu-tree';
import { DeleteDialog } from '../shared';
import { placementLabel } from './menu-group-list';
import { LINK_TYPE_LABELS, MenuItemForm } from './menu-item-form';

const STEPS: { step: TMenuStep; label: string; icon: typeof ArrowUp }[] = [
	{ step: 'up', label: 'Move up', icon: ArrowUp },
	{ step: 'down', label: 'Move down', icon: ArrowDown },
	{ step: 'outdent', label: 'Move out a level', icon: ArrowLeft },
	{ step: 'indent', label: 'Move into the item above', icon: ArrowRight },
];

/** Top and bottom quarters of a row place next to it, the middle places inside */
function dropPosition(event: React.DragEvent): TDropPosition {
	const box = event.currentTarget.getBoundingClientRect();
	const at = (event.clientY - box.top) / box.height;

	return at < 0.3 ? 'before' : at > 0.7 ? 'after' : 'inside';
}

function Preview({ items }: { items: TMenuItem[] }) {
	const shown = items.filter((item) => item.visible);

	if (shown.length === 0) return <p className="text-muted-foreground text-sm">Nothing to show yet.</p>;

	return (
		<ul className="flex flex-wrap items-start gap-x-6 gap-y-3">
			{shown.map((item) => (
				<li key={item.id} className="text-sm">
					<span className="flex items-center gap-1 font-medium">
						{item.title}
						{item.children.length > 0 && <ChevronDown className="size-3.5" />}
					</span>
					{item.children.length > 0 && (
						<ul className="text-muted-foreground mt-1 space-y-0.5 text-xs">
							{item.children.filter((child) => child.visible).map((child) => (
								<li key={child.id}>{child.title}</li>
							))}
						</ul>
					)}
				</li>
			))}
		</ul>
	);
}

function Builder({ group }: { group: TMenuGroup }) {
	const canManage = useCan('menu.navigation.manage');
	const problems = useMenuProblems(group.id).data?.data ?? {};
	const [saved, setSaved] = useState(group);
	const [items, setItems] = useState(group.items);
	const [editing, setEditing] = useState<{ item: TMenuItem; parentId: string | null; isNew: boolean } | null>(null);
	const [deleting, setDeleting] = useState<TMenuItem | null>(null);
	const [dragging, setDragging] = useState<string | null>(null);
	const [over, setOver] = useState<{ id: string; position: TDropPosition } | null>(null);
	const save = useContentMutation('menus', (data: TMenuItem[]) => siteApi.saveMenuItems(saved.id, { revision: saved.revision, items: data }));
	const dirty = JSON.stringify(items) !== JSON.stringify(saved.items);

	useEffect(() => {
		const warn = (event: BeforeUnloadEvent) => dirty && event.preventDefault();
		window.addEventListener('beforeunload', warn);
		return () => window.removeEventListener('beforeunload', warn);
	}, [dirty]);

	const apply = (next: TMenuItem[] | null, refusal = 'Menus go three levels deep at most') => {
		if (next) setItems(next);
		else toast.error(refusal);
	};

	const submit = (item: TMenuItem) => {
		if (!editing) return;

		if (!editing.isNew) setItems(updateItem(items, item));
		else if (!editing.parentId) setItems([...items, item]);
		else {
			const parent = findItem(items, editing.parentId)!;
			setItems(updateItem(items, { ...parent, children: [...parent.children, item] }));
		}
		setEditing(null);
	};

	const persist = () => {
		const parsed = menuItemsSchema.safeParse(items);
		if (!parsed.success) return toast.error(parsed.error.issues[0].message);

		save.mutate(items, {
			onSuccess: ({ data }) => {
				setSaved(data);
				setItems(data.items);
				toast.success('Menu saved');
			},
			onError: toastMutationError,
		});
	};

	const renderItems = (list: TMenuItem[], depth: number) => (
		<ul className={cn('space-y-2', depth > 1 && 'border-muted mt-2 ml-4 border-l pl-3 sm:ml-8')}>
			{list.map((item) => (
				<li key={item.id}>
					<div
						draggable={canManage}
						onDragStart={(event) => {
							event.dataTransfer.effectAllowed = 'move';
							event.dataTransfer.setData('text/plain', item.id);
							setDragging(item.id);
						}}
						onDragEnd={() => {
							setDragging(null);
							setOver(null);
						}}
						onDragOver={(event) => {
							if (!dragging) return;
							event.preventDefault();
							const position = dropPosition(event);
							if (over?.id !== item.id || over.position !== position) setOver({ id: item.id, position });
						}}
						onDrop={(event) => {
							event.preventDefault();
							if (dragging && dragging !== item.id) apply(moveItem(items, dragging, item.id, dropPosition(event)), 'That item cannot be moved there');
							setDragging(null);
							setOver(null);
						}}
						className={cn(
							'bg-card flex flex-wrap items-center gap-2 rounded-md border p-2',
							dragging === item.id && 'opacity-50',
							over?.id === item.id && over.position === 'before' && 'shadow-[0_-3px_0_0_var(--color-sky-500)]',
							over?.id === item.id && over.position === 'after' && 'shadow-[0_3px_0_0_var(--color-sky-500)]',
							over?.id === item.id && over.position === 'inside' && 'ring-2 ring-primary',
						)}
					>
						{canManage && <GripVertical className="text-muted-foreground size-4 shrink-0 cursor-grab" aria-hidden />}
						<div className="min-w-0 flex-1">
							<p className="flex items-center gap-2 text-sm font-medium">
								<span className="truncate">{item.title}</span>
								{!item.visible && <EyeOff className="text-muted-foreground size-3.5" aria-label="Hidden" />}
								{item.submenu === 'mega' && item.children.length > 0 && <Badge variant="outline">Mega</Badge>}
								{problems[item.id] && (
									<StatusBadge status={problems[item.id] === 'missing' ? 'failed' : 'pending'} title="The website leaves this item out until it is fixed">
										{problems[item.id] === 'missing' ? 'Target deleted' : 'Not public'}
									</StatusBadge>
								)}
							</p>
							<p className="text-muted-foreground truncate text-xs">
								{LINK_TYPE_LABELS[item.link_type]}
								{item.link_type === 'custom' && item.url && ` · ${item.url}`}
							</p>
						</div>
						{canManage && (
							<div className="flex items-center">
								{STEPS.map(({ step, label, icon: Icon }) => (
									<Button key={step} variant="ghost" size="sm" className="size-7 p-0" title={label} aria-label={`${label}: ${item.title}`} disabled={!stepItem(items, item.id, step)} onClick={() => apply(stepItem(items, item.id, step))}>
										<Icon className="size-3.5" />
									</Button>
								))}
								{depth < 3 && (
									<Button variant="ghost" size="sm" className="size-7 p-0" title="Add inside" aria-label={`Add inside: ${item.title}`} onClick={() => setEditing({ item: createMenuItem(), parentId: item.id, isNew: true })}>
										<Plus className="size-3.5" />
									</Button>
								)}
								<Button variant="ghost" size="sm" className="size-7 p-0" title="Edit" aria-label={`Edit: ${item.title}`} onClick={() => setEditing({ item, parentId: depth === 1 ? null : 'nested', isNew: false })}>
									<Pencil className="size-3.5" />
								</Button>
								<Button variant="ghost" size="sm" className="size-7 p-0 text-destructive" title="Remove" aria-label={`Remove: ${item.title}`} onClick={() => setDeleting(item)}>
									<Trash2 className="size-3.5" />
								</Button>
							</div>
						)}
					</div>
					{item.children.length > 0 && renderItems(item.children, depth + 1)}
				</li>
			))}
		</ul>
	);

	return (
		<>
			<div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
				<section aria-label="Menu structure">
					<div className="mb-3 flex flex-wrap items-center gap-2">
						<h2 className="mr-auto text-sm font-semibold">{`${placementLabel(saved.placement)} · ${saved.locale.toUpperCase()}`}</h2>
						{canManage && (
							<>
								<Button variant="outline" size="sm" onClick={() => setEditing({ item: createMenuItem(), parentId: null, isNew: true })}>
									<Plus className="mr-1.5 size-4" />
									Add item
								</Button>
								<Button variant="outline" size="sm" disabled={!dirty || save.isPending} onClick={() => setItems(saved.items)}>
									Reset
								</Button>
								<Button size="sm" disabled={!dirty || save.isPending} onClick={persist}>
									{save.isPending && <Loader2 className="mr-1.5 size-4 animate-spin" />}
									Save menu
								</Button>
							</>
						)}
					</div>
					{items.length === 0 ? (
						<EmptyState title="This menu is empty." className="rounded-md border border-dashed" />
					) : (
						renderItems(items, 1)
					)}
				</section>
				<aside className="h-fit rounded-lg border p-4">
					<h2 className="mb-3 text-sm font-semibold">Preview</h2>
					<Preview items={items} />
				</aside>
			</div>

			{editing && (
				<MenuItemForm
					item={editing.item}
					isNew={editing.isNew}
					locale={saved.locale}
					isTopLevel={!editing.parentId}
					onSave={submit}
					onClose={() => setEditing(null)}
				/>
			)}

			<DeleteDialog
				title="Remove menu item"
				target={deleting?.title ?? null}
				description="it is removed together with everything under it, once you save."
				busy={false}
				onClose={() => setDeleting(null)}
				onConfirm={() => {
					if (deleting) setItems(removeItem(items, deleting.id));
					setDeleting(null);
				}}
			/>
		</>
	);
}

export function MenuBuilder() {
	const [groupId, setGroupId] = useQueryState('group');
	const { data, isLoading, isError } = useMenuGroups();
	const groups = data?.data ?? [];
	const group = groups.find((item) => item.id === groupId) ?? groups[0];

	return (
		<>
			<PageHeader
				breadcrumbs={[{ label: 'Dashboard', href: '/gundala-admin/d' }, { label: 'Website' }, { label: 'Menu' }]}
				title="Menu"
				description="Arrange the items of a menu by dragging them or with the arrows."
			/>

			{isLoading ? (
				<Skeleton className="h-64 w-full" />
			) : !group ? (
				<p className="text-muted-foreground rounded-md border border-dashed py-12 text-center text-sm">
					{isError ? 'The menus could not be loaded.' : (
						<>
							There is no menu group yet. <Link href="/gundala-admin/d/menu-groups" className="underline">Create one first.</Link>
						</>
					)}
				</p>
			) : (
				<>
					<div className="mb-4 max-w-sm">
						<Select value={group.id} onValueChange={setGroupId}>
							<SelectTrigger aria-label="Menu group">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{groups.map((item) => (
									<SelectItem key={item.id} value={item.id}>{`${item.title} (${item.locale.toUpperCase()})`}</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					<Builder key={group.id} group={group} />
				</>
			)}
		</>
	);
}
