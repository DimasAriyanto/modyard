import { isEmbeddableMapsUrl, translatedText } from '@/contracts';
import { db } from '@/server/databases/client';
import { settingService } from '@/server/services/setting.service';
import { ConflictError, NotFoundError } from '@/server/errors';
import { DEFAULT_CONTENT_LOCALE } from '@/i18n/config';
import { blankToNull } from '@/libs/string';
import type { TSite, TSiteLink } from '@/types/site';
import { lookStyles } from '../site-style';
import {
	DEFAULT_INFORMATION,
	DEFAULT_THEME,
	MENU_MAX_ITEMS,
	informationSchema,
	themeSchema,
	type TCreateMenuGroupRequest,
	type TInformation,
	type TMenuItem,
	type TMenuProblems,
	type TMenuPlacement,
	type TMenuReference,
	type TSaveMenuItemsRequest,
	type TSaveSeoRequest,
	type TSeoEntry,
	type TSeoFields,
	type TSeoTargetType,
	type TSitemapPath,
	type TTheme,
	type TUpdateMenuGroupRequest,
} from '../site-contracts';
import { createId } from '../ids';
import { addressesOf, categoryPath, collectionPath, entryPath } from './addresses';
import { mediaUsageRepository } from './media-usage';
import { menuRepository, seoRepository, siteSettingRepository, targetRepository } from './site-repository';

// ---------- addresses ----------


// ---------- menus ----------

async function findGroup(id: string) {
	const group = await menuRepository.findById(id);
	if (!group) throw new NotFoundError('Menu group');

	return group;
}

async function assertFreePlacement(locale: string, placement: string, excludeId?: string) {
	if (await menuRepository.findByPlacement(locale, placement, excludeId)) {
		throw new ConflictError('Another menu of this language already sits there');
	}
}

export const menuService = {
	getAll: () => menuRepository.findAll(),
	getById: findGroup,

	async create(data: TCreateMenuGroupRequest & { created_by?: string }) {
		await assertFreePlacement(data.locale, data.placement);

		return menuRepository.create({ ...data, description: blankToNull(data.description), items: [], updated_by: data.created_by });
	},

	/** Starts the menu of a language from the one of another, hidden until it is ready */
	async createTranslation(id: string, locale: string, userId?: string) {
		const source = await findGroup(id);
		await assertFreePlacement(locale, source.placement);

		return menuRepository.create({
			locale,
			placement: source.placement,
			title: source.title,
			description: source.description,
			is_active: false,
			items: await translateItems(source.items, locale),
			created_by: userId,
			updated_by: userId,
		});
	},

	async update(id: string, data: TUpdateMenuGroupRequest & { updated_by?: string }) {
		const current = await findGroup(id);
		await assertFreePlacement(data.locale ?? current.locale, data.placement ?? current.placement, id);

		return menuRepository.update(id, { ...data, description: data.description === undefined ? undefined : blankToNull(data.description) });
	},

	async saveItems(id: string, data: TSaveMenuItemsRequest, userId?: string) {
		await findGroup(id);
		const saved = await menuRepository.saveItems(id, data.revision, data.items, userId);
		if (!saved) throw new ConflictError('This menu was changed somewhere else. Reload it before saving.');

		return saved;
	},

	async remove(id: string) {
		await findGroup(id);
		await menuRepository.delete(id);
	},

	/**
	 * Puts pages at the end of the header menu of a language, which is made if there is none. A page that is
	 * in it already is not added again
	 */
	async addPages(locale: string, pages: { id: string; title: string }[], userId?: string): Promise<{ added: number }> {
		const found = (await menuRepository.findAll({ locale })).find((group) => group.placement === 'header-main');
		const group = found ?? (await menuService.create({ title: 'Main menu', locale: locale as 'id' | 'en', placement: 'header-main', description: '', is_active: true, created_by: userId }));
		const items = (group.items ?? []) as TMenuItem[];
		const linked = new Set(items.filter((item) => item.link_type === 'page').map((item) => item.target_id));

		const fresh: TMenuItem[] = pages
			.filter((page) => !linked.has(page.id))
			.slice(0, Math.max(0, MENU_MAX_ITEMS - items.length))
			.map((page) => ({ id: createId(), title: page.title, description: '', link_type: 'page', target_id: page.id, url: '', new_tab: false, submenu: 'dropdown', visible: true, children: [] }));
		if (fresh.length === 0) return { added: 0 };

		const saved = await menuRepository.saveItems(group.id, group.revision, [...items, ...fresh], userId);
		if (!saved) throw new ConflictError('This menu was changed somewhere else. Try again.');

		return { added: fresh.length };
	},

	/**
	 * The items of a menu whose target a visitor cannot reach: deleted, or not public. The website leaves such an item out
	 * without saying so, so the editor of the menu is told
	 */
	async problems(id: string): Promise<TMenuProblems> {
		const group = await findGroup(id);
		const [live, all, categories] = await Promise.all([targetRepository.liveEntries(), targetRepository.entries(), targetRepository.categories()]);
		const urls = urlsFor(group.locale, live, all, categories);
		const exists = new Set([...all.map((entry) => entry.id), ...categories.map((category) => category.id)]);
		const problems: TMenuProblems = {};

		const walk = (items: TMenuItem[]) => {
			for (const item of items) {
				if (['page', 'post', 'category'].includes(item.link_type) && item.target_id && !urls.has(item.target_id)) {
					problems[item.id] = exists.has(item.target_id) ? 'hidden' : 'missing';
				}
				walk(item.children);
			}
		};
		walk((group.items ?? []) as TMenuItem[]);

		return problems;
	},

	/** What an item of this language can link to */
	async references(type: 'page' | 'post' | 'category', locale: string): Promise<TMenuReference[]> {
		if (type === 'category') {
			const categories = await targetRepository.categories();

			return categories
				.filter((item) => item.locale === locale)
				.map((item) => ({ id: item.id, title: item.name, url: categoryPath(item.slug) }));
		}

		const entries = await targetRepository.entries();

		return entries
			.filter((item) => item.type === type && item.locale === locale)
			.map((item) => ({ id: item.id, title: item.title, url: entryPath(item) }));
	},
};

type TVersion = { id: string; translation_group: string; locale: string };

/** For any version of a content, the address of the one to send this visitor to. Contents with no public version are left out */
function addressesFor<T extends TVersion>(all: TVersion[], publicOnes: T[], locale: string, address: (item: T) => string) {
	return all.flatMap((item) => {
		const versions = publicOnes.filter((other) => other.translation_group === item.translation_group);
		const chosen =
			versions.find((other) => other.locale === locale) ??
			versions.find((other) => other.id === item.id) ??
			versions.find((other) => other.locale === DEFAULT_CONTENT_LOCALE) ??
			versions[0];

		return chosen ? [[item.id, address(chosen)] as const] : [];
	});
}

/** The address of every page, post and category that a visitor of this language can reach, by the id of any of its versions */
function urlsFor(
	locale: string,
	publicEntries: Awaited<ReturnType<typeof targetRepository.liveEntries>>,
	allEntries: Awaited<ReturnType<typeof targetRepository.entries>>,
	categories: Awaited<ReturnType<typeof targetRepository.categories>>,
) {
	return new Map<string, string>([
		...addressesFor(allEntries, publicEntries, locale, entryPath),
		...addressesFor(categories, categories.filter((item) => item.is_active), locale, (item) => categoryPath(item.slug)),
	]);
}

/** The items of a menu, pointing at the versions of another language where there are some */
async function translateItems(items: TMenuItem[], locale: string) {
	const [entries, categories] = await Promise.all([targetRepository.entries(), targetRepository.categories()]);
	const targets = [
		...entries.map(({ id, translation_group, locale, title }) => ({ id, translation_group, locale, title })),
		...categories.map(({ id, translation_group, locale, name }) => ({ id, translation_group, locale, title: name })),
	];

	const translate = (list: TMenuItem[]): TMenuItem[] =>
		list.map((item) => {
			const source = targets.find((target) => target.id === item.target_id);
			const twin = source && targets.find((target) => target.translation_group === source.translation_group && target.locale === locale);

			return {
				...item,
				target_id: twin?.id ?? item.target_id,
				// A title that was only the target's follows the new target; one written by hand stays to be translated
				title: twin && item.title === source.title ? twin.title : item.title,
				children: translate(item.children),
			};
		});

	return translate(items);
}

/** Turns stored items into links. An item whose target is not public is left out, with what is under it */
function resolveItems(items: TMenuItem[], urls: Map<string, string>, megaMenu: boolean): TSiteLink[] {
	return items.flatMap((item) => {
		if (!item.visible) return [];

		const href = item.link_type === 'heading' ? null : item.link_type === 'custom' ? item.url || null : (urls.get(item.target_id!) ?? undefined);
		if (href === undefined) return [];

		const children = resolveItems(item.children, urls, megaMenu);
		// A heading with nothing under it, or a link without an address, leads nowhere
		if (href === null && children.length === 0) return [];

		return [{ id: item.id, title: item.title, description: item.description, href, newTab: item.new_tab, mega: megaMenu && item.submenu === 'mega', children }];
	});
}

// ---------- theme and information ----------

export const siteSettingService = {
	async theme(): Promise<TTheme> {
		const stored = themeSchema.safeParse(await siteSettingRepository.get('theme'));

		return stored.success ? stored.data : DEFAULT_THEME;
	},

	async saveTheme(theme: TTheme, userId?: string) {
		await siteSettingRepository.set('theme', theme, userId);

		return theme;
	},

	async information(): Promise<TInformation> {
		const stored = informationSchema.safeParse(await siteSettingRepository.get('information'));

		return stored.success ? stored.data : DEFAULT_INFORMATION;
	},

	async saveInformation(information: TInformation, userId?: string) {
		await db.transaction(async (tx) => {
			await siteSettingRepository.set('information', information, userId, tx);
			await mediaUsageRepository.replaceForInformation(information.faviconUrl, tx);
		});

		return information;
	},
};

// ---------- SEO ----------

export const seoService = {
	async getAll(): Promise<TSeoEntry[]> {
		const [rows, entries] = await Promise.all([seoRepository.findAll(), targetRepository.entries()]);
		const titles = new Map(entries.map((entry) => [entry.id, entry.title]));

		return rows.map(({ fields, target_id, target_type, id, locale, updated_at }) => ({
			...fields,
			id,
			locale,
			updated_at,
			target_type: target_type as TSeoTargetType,
			target_id: target_id || null,
			target_title: target_type === 'global' ? 'Whole website' : (titles.get(target_id) ?? 'Deleted content'),
		}));
	},

	async save({ locale, target_type, target_id, ...fields }: TSaveSeoRequest, userId?: string) {
		if (target_id) {
			const entries = await targetRepository.entries();
			if (!entries.some((entry) => entry.id === target_id && entry.type === target_type && entry.locale === locale)) {
				throw new ConflictError('Choose content of the same language');
			}
		}

		return seoRepository.save(locale, target_type, target_id ?? '', fields, userId);
	},

	async remove(id: string) {
		if (!(await seoRepository.findById(id))) throw new NotFoundError('SEO settings');
		await seoRepository.delete(id);
	},
};

/**
 * What applies to one page or post: its own settings, with the blanks filled by the global ones.
 * Titles are not inherited, or every page would carry the same one
 */
export async function resolveSeo(locale: string, type: 'page' | 'post', targetId: string): Promise<TSeoFields | null> {
	const [own, global] = await Promise.all([seoRepository.find(locale, type, targetId), seoRepository.find(locale, 'global')]);
	if (!own && !global) return null;

	const base: TSeoFields = own?.fields ?? {
		meta_title: '',
		meta_description: '',
		keywords: '',
		canonical_url: '',
		og_title: '',
		og_description: '',
		twitter_title: '',
		twitter_description: '',
		indexable: true,
		followable: true,
	};

	return {
		...base,
		keywords: base.keywords || (global?.fields.keywords ?? ''),
		indexable: base.indexable && (global?.fields.indexable ?? true),
		followable: base.followable && (global?.fields.followable ?? true),
	};
}

// ---------- the public site ----------

function globalMetadata(fields: TSeoFields | undefined, faviconUrl: string): TSite['metadata'] {
	const metadata: TSite['metadata'] = {};
	if (faviconUrl) metadata.icons = { icon: faviconUrl };
	if (!fields) return metadata;

	if (fields.meta_description) metadata.description = fields.meta_description;
	if (fields.keywords) metadata.keywords = fields.keywords;
	if (fields.og_title || fields.og_description) {
		metadata.openGraph = { title: fields.og_title || undefined, description: fields.og_description || undefined, type: 'website' };
	}
	if (fields.twitter_title || fields.twitter_description) {
		metadata.twitter = { title: fields.twitter_title || undefined, description: fields.twitter_description || undefined };
	}
	if (!fields.indexable || !fields.followable) metadata.robots = { index: fields.indexable, follow: fields.followable };

	return metadata;
}

export const siteService = {
	/** Everything around the content of a public page */
	async chrome(locale: string = DEFAULT_CONTENT_LOCALE): Promise<TSite> {
		const [groups, theme, information, entries, allEntries, categories, globalSeo, settings] = await Promise.all([
			menuRepository.findAll(),
			siteSettingService.theme(),
			siteSettingService.information(),
			targetRepository.liveEntries(),
			targetRepository.entries(),
			targetRepository.categories(),
			seoRepository.find(locale, 'global'),
			settingService.getSettings(),
		]);

		const urls = urlsFor(locale, entries, allEntries, categories);

		// The visitor's language, else the default one
		const menu = (placement: TMenuPlacement) => {
			const group =
				groups.find((item) => item.is_active && item.placement === placement && item.locale === locale) ??
				groups.find((item) => item.is_active && item.placement === placement && item.locale === DEFAULT_CONTENT_LOCALE);

			return group ? resolveItems(group.items, urls, theme.megaMenu) : [];
		};

		const text = (base: string, versions: Parameters<typeof translatedText>[1]) => translatedText(base, versions, locale, settings.default_content_locale);
		const tagline = text(information.tagline, information.taglineTranslations);

		const mapsUrl = settings.maps_url ?? '';
		const phones = [
			{ kind: 'phone' as const, number: information.phone2, extension: information.phone2Extension },
			{ kind: 'mobile' as const, number: information.mobile, extension: '' },
			{ kind: 'whatsapp' as const, number: information.whatsapp, extension: '' },
		].filter((phone) => phone.number);

		return {
			header: {
				layout: theme.headerLayout,
				sticky: theme.stickyHeader,
				main: menu('header-main'),
				secondary: menu('header-secondary'),
				buttons: theme.headerButtons.filter((button) => button.url).map(({ labels, ...button }) => ({ ...button, label: text(button.label, labels) })),
				tagline,
				phoneExtension: information.phoneExtension,
			},
			footer: {
				layout: theme.footerLayout,
				showMenu: theme.showFooterMenu,
				menuColumns: theme.footerMenuColumns,
				main: menu('footer-main'),
				secondary: menu('footer-secondary'),
				showSocialLinks: theme.showSocialLinks,
				showCopyright: theme.showCopyright,
				copyrightText: text(theme.copyrightText, theme.copyrightTranslations),
				address: [information.city, information.province, information.postalCode, information.country].filter(Boolean).join(', '),
				mapUrl: theme.showFooterMap && isEmbeddableMapsUrl(mapsUrl) ? mapsUrl : null,
				phoneExtension: information.phoneExtension,
				phones,
				tagline,
			},
			breadcrumb: theme.showBreadcrumb,
			colors: theme.colors,
			style: lookStyles(theme),
			whatsapp: information.whatsapp,
			metadata: globalMetadata(globalSeo?.fields, information.faviconUrl),
		};
	},

	/** The public addresses of this module, without those search engines were told to skip */
	async sitemap(): Promise<TSitemapPath[]> {
		const [entries, collections, seo, config] = await Promise.all([
			targetRepository.liveEntries(),
			targetRepository.publishedCollections(),
			seoRepository.findAll(),
			settingService.getLanguageConfig(),
		]);
		const hidden = new Set(seo.filter((row) => row.target_id && !row.fields.indexable).map((row) => row.target_id));
		const visible = entries.filter((entry) => !hidden.has(entry.id));

		/** Each version of a content with the addresses of its other languages */
		const listed = <T extends { translation_group: string; locale: string; updated_at: string }>(items: T[], pathOf: (item: T) => string) =>
			Promise.all(
				items.map(async (item) => {
					const versions = items.filter((other) => other.translation_group === item.translation_group);
					const { at, shown, alternates } = await addressesOf(versions, pathOf, config);

					return shown(item) ? [{ path: at(item).path, updated_at: item.updated_at, alternates }] : [];
				}),
			).then((rows) => rows.flat());

		const paths = [...(await listed(visible, entryPath)), ...(await listed(collections, collectionPath))];

		// The list of posts of each language, as fresh as its newest one
		const posts = visible.filter((entry) => entry.type === 'post');
		const lists = [...new Set(posts.map((entry) => entry.locale))].map((locale) => ({
			locale,
			updated_at: posts.filter((entry) => entry.locale === locale).map((entry) => entry.updated_at).sort().at(-1)!,
		}));
		paths.push(...(await listed(lists.map((item) => ({ ...item, translation_group: 'posts' })), () => '/posts')));

		return [...new Map(paths.map((item) => [item.path, item])).values()];
	},
};
