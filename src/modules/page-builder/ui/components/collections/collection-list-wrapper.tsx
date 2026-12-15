'use client';

import { Fragment, useState } from 'react';
import { parseAsInteger, useQueryState } from 'nuqs';
import { type LegacyColumnDef as ColumnDef } from '@tanstack/react-table/legacy';
import { ExternalLink, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/components/data-table';
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header';
import { DataTableFacetedFilter } from '@/components/data-table/data-table-faceted-filter';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { CONTENT_LOCALES, type TContentLocale } from '@/contracts';
import dayjs from '@/libs/dayjs';
import { toastMutationError } from '@/libs/toast';
import { CONTENT_STATUSES, type TCollection, type TCollectionEntry } from '@/modules/page-builder/contracts';
import * as contentApi from '@/modules/page-builder/ui/apis/content.api';
import { useCan, useCollections, useContentMutation } from '@/modules/page-builder/ui/hooks/use-content';
import { LanguageMarks } from '../language-marks';
import { DeleteDialog, LOCALE_LABELS } from '../shared';
import { CollectionForm } from './collection-form';

const KINDS = {
	albums: {
		title: 'Galleries',
		noun: 'Album',
		items: 'Pictures',
		path: '/galleries',
		permission: 'menu.album.manage',
		description: 'Albums of activities and documentation, built from the media library.',
	},
	downloads: {
		title: 'Download Center',
		noun: 'Collection',
		items: 'Files',
		path: '/downloads',
		permission: 'menu.download.manage',
		description: 'Collections of documents and files for your visitors.',
	},
} as const;

const STATUS_DOT = { published: 'bg-success', draft: 'bg-warning', archived: 'bg-muted-foreground' };

type TEditing = { collection: TCollectionEntry | null; translation?: { source: TCollectionEntry; locale: TContentLocale } };

export function CollectionListWrapper({ kind }: { kind: contentApi.TCollectionKind }) {
	const text = KINDS[kind];
	const canManage = useCan(text.permission);
	const [editing, setEditing] = useState<TEditing | null>(null);
	const [deleteTarget, setDeleteTarget] = useState<TCollectionEntry | null>(null);
	const [keywords] = useQueryState('keywords');
	const [status] = useQueryState('status');
	const [page] = useQueryState('page', parseAsInteger.withDefault(1));
	const [limit] = useQueryState('limit', parseAsInteger.withDefault(10));

	const { data, isLoading, isError } = useCollections(kind, { page, limit, search: keywords ?? undefined, status: status ?? undefined });
	const remove = useContentMutation('collections', (id: string) => contentApi.deleteCollection(kind, id));

	const columns: ColumnDef<TCollection>[] = [
		{
			accessorKey: 'title',
			header: ({ column }) => <DataTableColumnHeader column={column} title={text.noun} />,
			cell: ({ row }) => (
				<div className="max-w-[360px]">
					<p className="truncate font-medium">{row.original.title}</p>
					<p className="text-muted-foreground truncate text-xs">{text.path}/{row.original.slug}</p>
				</div>
			),
		},
		{ id: 'items', header: text.items, cell: ({ row }) => <span className="text-sm">{row.original.items.length}</span> },
		{
			id: 'languages',
			header: 'Languages',
			enableSorting: false,
			cell: ({ row }) => (
				<LanguageMarks
					versions={row.original.translations}
					canManage={canManage}
					dot={(version) => STATUS_DOT[version.status]}
					describe={(version) => `${version.status}: ${version.title}`}
					onOpen={(version) => setEditing({ collection: version })}
					onCreate={(locale) => setEditing({ collection: null, translation: { source: row.original, locale } })}
				/>
			),
		},
		{
			accessorKey: 'updated_at',
			header: ({ column }) => <DataTableColumnHeader column={column} title="Updated" />,
			cell: ({ row }) => <span className="text-sm whitespace-nowrap">{dayjs.utc(row.original.updated_at).local().format('DD MMM YYYY')}</span>,
		},
		{
			id: 'actions',
			header: 'Actions',
			enableSorting: false,
			cell: ({ row }) => (
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label={`Actions for ${row.original.title}`} title="Actions">
							<MoreHorizontal className="size-4" />
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end" className="w-44">
						{CONTENT_LOCALES.flatMap((locale) => row.original.translations.find((item) => item.locale === locale) ?? []).map((version, index) => (
							<Fragment key={version.id}>
								{index > 0 && <DropdownMenuSeparator />}
								<DropdownMenuLabel className="text-muted-foreground text-xs">{LOCALE_LABELS[version.locale as TContentLocale]}</DropdownMenuLabel>
								{canManage && (
									<DropdownMenuItem onSelect={() => setEditing({ collection: version })}>
										<Pencil />
										Edit
									</DropdownMenuItem>
								)}
								{version.status === 'published' && (
									<DropdownMenuItem asChild>
										<a href={`${text.path}/${version.slug}`} target="_blank" rel="noopener noreferrer">
											<ExternalLink />
											Open
										</a>
									</DropdownMenuItem>
								)}
								{canManage && (
									<DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setDeleteTarget(version)}>
										<Trash2 />
										Delete
									</DropdownMenuItem>
								)}
							</Fragment>
						))}
					</DropdownMenuContent>
				</DropdownMenu>
			),
		},
	];

	const Filters = () => (
		<DataTableFacetedFilter paramName="status" title="Status" options={CONTENT_STATUSES.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }))} />
	);

	const Actions = () => (
		<Button onClick={() => setEditing({ collection: null })} size="sm">
			<Plus className="mr-2 h-4 w-4" />
			Add {text.noun}
		</Button>
	);

	return (
		<>
			<PageHeader
				breadcrumbs={[{ label: 'Dashboard', href: '/gundala-admin/d' }, { label: 'Website' }, { label: text.title }]}
				title={text.title}
				description={text.description}
			/>

			<DataTable
				columns={columns}
				data={data?.data ?? []}
				meta={{ limit, total: data?.meta?.pagination?.total ?? 0 }}
				FilterComp={Filters}
				CreateComp={canManage ? Actions : undefined}
				isError={isError}
				isLoading={isLoading}
			/>

			{editing && <CollectionForm kind={kind} {...editing} onClose={() => setEditing(null)} />}

			<DeleteDialog
				title={`Delete ${text.noun.toLowerCase()}`}
				target={deleteTarget ? `${deleteTarget.title} (${LOCALE_LABELS[deleteTarget.locale as TContentLocale]})` : null}
				description="the files stay in the media library. This cannot be undone."
				busy={remove.isPending}
				onClose={() => setDeleteTarget(null)}
				onConfirm={() =>
					deleteTarget &&
					remove.mutate(deleteTarget.id, {
						onSuccess: () => {
							toast.success('Deleted');
							setDeleteTarget(null);
						},
						onError: toastMutationError,
					})
				}
			/>
		</>
	);
}
