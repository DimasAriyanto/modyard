'use client';

/** Pages and posts show up once in their list, with every language of them */
import { Fragment } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ExternalLink, EyeOff, Loader2, MoreHorizontal, PenTool, Plus, Settings2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CONTENT_LOCALES, type TContentLocale } from '@/contracts';
import dayjs from '@/libs/dayjs';
import { toastMutationError } from '@/libs/toast';
import { cn } from '@/libs/utils';
import type { TEntryType, TPageEntry } from '@/modules/page-builder/contracts';
import { useCreateTranslation } from '@/modules/page-builder/ui/hooks/use-page';
import { LOCALE_LABELS } from './shared';

const EDITOR = { page: '/gundala-admin/d/page-builder', post: '/gundala-admin/d/posts' };

export const publicPath = (page: Pick<TPageEntry, 'is_home' | 'slug'>) => (page.is_home ? '/' : `/${page.slug}`);

const addressOf = (type: TEntryType, entry: TPageEntry) => (type === 'post' ? `/posts/${entry.slug}` : publicPath(entry));

export const isScheduled = (entry: TPageEntry) => entry.status === 'published' && !!entry.published_at && dayjs.utc(entry.published_at).isAfter(dayjs());

/** Copies one version into a language that has none yet, and opens it */
export function useCreateVersion(type: TEntryType) {
	const router = useRouter();
	const mutation = useCreateTranslation(type);

	const create = (id: string, locale: TContentLocale) =>
		mutation.mutate(
			{ id, locale },
			{
				onSuccess: ({ data }) => {
					toast.success(`${LOCALE_LABELS[locale]} draft created, now translate it`);
					router.push(`${EDITOR[type]}/${data.id}`);
				},
				onError: toastMutationError,
			},
		);

	return { create, busy: mutation.isPending };
}

const STATUS_DOT = { published: 'bg-success', draft: 'bg-warning', archived: 'bg-muted-foreground' };

const find = (versions: TPageEntry[], locale: string) => versions.find((version) => version.locale === locale);

/** One mark per language: open the version, or make it */
export function LanguageBadges({ type, versions, canManage }: { type: TEntryType; versions: TPageEntry[]; canManage: boolean }) {
	const { create, busy } = useCreateVersion(type);
	const style = 'inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-semibold uppercase';

	return (
		<div className="flex items-center gap-1.5">
			{CONTENT_LOCALES.map((locale) => {
				const version = find(versions, locale);

				if (!version) {
					if (!canManage) return null;

					return (
						<Button variant={null} size={null}
							key={locale}
							type="button"
							disabled={busy}
							onClick={() => create(versions[0].id, locale)}
							className={cn(style, 'text-muted-foreground hover:bg-accent border-dashed')}
							title={`Create the ${LOCALE_LABELS[locale]} version`}
							aria-label={`Create the ${LOCALE_LABELS[locale]} version`}
						>
							{locale}
							{busy ? <Loader2 className="size-3 animate-spin" /> : <Plus className="size-3" />}
						</Button>
					);
				}

				const state = isScheduled(version) ? 'scheduled' : version.status;
				const label = `${LOCALE_LABELS[locale]}, ${state}: ${version.title}`;
				const content = (
					<>
						{locale}
						<span className={cn('size-1.5 rounded-full', isScheduled(version) ? 'bg-primary' : STATUS_DOT[version.status])} />
					</>
				);

				return canManage ? (
					<Link key={locale} href={`${EDITOR[type]}/${version.id}`} className={cn(style, 'hover:bg-accent')} title={label} aria-label={`Edit ${label}`}>
						{content}
					</Link>
				) : (
					<span key={locale} className={style} title={label}>
						{content}
					</span>
				);
			})}
		</div>
	);
}

type TVersionActions = {
	type: TEntryType;
	versions: TPageEntry[];
	canManage: boolean;
	onSettings: (version: TPageEntry) => void;
	onUnpublish: (version: TPageEntry) => void;
	onDelete: (version: TPageEntry) => void;
};

/** Everything that can be done with each language, in one menu */
export function VersionActions({ type, versions, canManage, onSettings, onUnpublish, onDelete }: TVersionActions) {
	const ordered = CONTENT_LOCALES.flatMap((locale) => find(versions, locale) ?? []);

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label="Actions" title="Actions">
					<MoreHorizontal className="size-4" />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-52">
				{ordered.map((version, index) => (
					<Fragment key={version.id}>
						{index > 0 && <DropdownMenuSeparator />}
						<DropdownMenuLabel className="text-muted-foreground text-xs">{LOCALE_LABELS[version.locale as TContentLocale]}</DropdownMenuLabel>
						{canManage && (
							<>
								<DropdownMenuItem asChild>
									<Link href={`${EDITOR[type]}/${version.id}`}>
										<PenTool />
										Edit content
									</Link>
								</DropdownMenuItem>
								<DropdownMenuItem onSelect={() => onSettings(version)}>
									<Settings2 />
									Settings
								</DropdownMenuItem>
							</>
						)}
						{version.status === 'published' && !isScheduled(version) && (
							<DropdownMenuItem asChild>
								<a href={addressOf(type, version)} target="_blank" rel="noopener noreferrer">
									<ExternalLink />
									Open
								</a>
							</DropdownMenuItem>
						)}
						{canManage && version.status === 'published' && (
							<DropdownMenuItem onSelect={() => onUnpublish(version)}>
								<EyeOff />
								Unpublish
							</DropdownMenuItem>
						)}
						{canManage && (
							<DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => onDelete(version)}>
								<Trash2 />
								Delete
							</DropdownMenuItem>
						)}
					</Fragment>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

/** In the editor: move between the languages of what is being edited */
export function VersionSwitcher({ type, current, versions, onOpen }: { type: TEntryType; current: string; versions: TPageEntry[]; onOpen: (path: string) => void }) {
	const mutation = useCreateTranslation(type);

	return (
		<div className="flex items-center rounded-md border p-0.5" role="group" aria-label="Language">
			{CONTENT_LOCALES.map((locale) => {
				const version = find(versions, locale);

				return (
					<Button
						key={locale}
						variant={version?.id === current ? 'secondary' : 'ghost'}
						size="sm"
						className={cn('h-7 gap-1 px-2 text-xs font-semibold uppercase', !version && 'text-muted-foreground')}
						aria-pressed={version?.id === current}
						aria-label={version ? LOCALE_LABELS[locale] : `Create the ${LOCALE_LABELS[locale]} version from the saved draft`}
						title={version ? LOCALE_LABELS[locale] : `Create the ${LOCALE_LABELS[locale]} version from the saved draft`}
						disabled={mutation.isPending}
						onClick={() => {
							if (version?.id === current) return;
							if (version) return onOpen(`${EDITOR[type]}/${version.id}`);

							mutation.mutate(
								{ id: current, locale },
								{
									onSuccess: ({ data }) => {
										toast.success(`${LOCALE_LABELS[locale]} draft created, now translate it`);
										onOpen(`${EDITOR[type]}/${data.id}`);
									},
									onError: toastMutationError,
								},
							);
						}}
					>
						{locale}
						{!version && <Plus className="size-3" />}
					</Button>
				);
			})}
		</div>
	);
}
