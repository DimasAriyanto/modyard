import { ConflictError, NotFoundError } from '@/server/errors';
import { getStorage } from '@/server/utils/storage';
import { DEFAULT_CONTENT_LOCALE } from '@/i18n/config';
import { blankToNull } from '@/libs/string';
import {
	type TContentStatus,
	type TCreateAssetRequest,
	type TCreateCategoryRequest,
	type TCreateCollectionRequest,
	type TFolderRequest,
	type TUpdateAssetRequest,
	type TUpdateCategoryRequest,
	type TUpdateCollectionRequest,
	baseSlugSchema,
} from '../contracts';
import { toPublicCollection } from './blocks';
import { categoryRepository, collectionRepository, mediaRepository } from './content-repository';
import { mediaUsageRepository } from './media-usage';
import { pageRepository } from './repository';
import { addressesOf, collectionPath } from './addresses';
import { resolveSlug } from './service';

// ---------- categories ----------

/** A category may not sit under itself or under one of its own children */
async function assertParent(parentId: string | null | undefined, locale: string, ownId?: string) {
	let current = parentId;

	while (current) {
		if (current === ownId) throw new ConflictError('A category cannot be placed under itself');
		const parent = await categoryRepository.findById(current);
		if (!parent || parent.locale !== locale) throw new ConflictError('Choose a parent of the same language');
		current = parent.parent_id;
	}
}

async function findCategory(id: string) {
	const category = await categoryRepository.findById(id);
	if (!category) throw new NotFoundError('Category');

	return category;
}

async function assertCategorySlug(locale: string, slug: string, excludeId?: string) {
	const existing = await categoryRepository.findBySlug(locale, slug);
	if (existing && existing.id !== excludeId) throw new ConflictError('Another category already uses this address');
}

async function assertLanguageFree(group: string, locale: string) {
	if ((await categoryRepository.findByGroup(group)).some((row) => row.locale === locale)) {
		throw new ConflictError('This category already has a version in that language');
	}
}

async function findTwin(slug: string, locale: string) {
	for (const match of await categoryRepository.findAllBySlug(slug)) {
		if (!(await categoryRepository.findByGroup(match.translation_group)).some((row) => row.locale === locale)) return match;
	}
}

export const categoryService = {
	getAll: (filter: { locale?: string; search?: string }) => categoryRepository.findAll(filter),

	async create({ translation_of, ...data }: TCreateCategoryRequest & { created_by?: string }) {
		const slug = data.slug || resolveSlug(undefined, data.name, baseSlugSchema);
		const named = translation_of ? await findCategory(translation_of) : undefined;
		if (named) await assertLanguageFree(named.translation_group, data.locale);
		await assertCategorySlug(data.locale, slug);
		// Without being told, a category with the same address in another language is the same one
		const source = named ?? (await findTwin(slug, data.locale));
		await assertParent(data.parent_id, data.locale);

		const category = await categoryRepository.create({
			...data,
			translation_group: source?.translation_group,
			slug,
			description: blankToNull(data.description),
			updated_by: data.created_by,
		});
		// Posts translated before their category was
		if (source) await pageRepository.adoptCategory(source.id, category.id, category.locale);

		return category;
	},

	async update(id: string, data: TUpdateCategoryRequest & { updated_by?: string }) {
		const current = await findCategory(id);
		const locale = data.locale ?? current.locale;
		const slug = data.slug === undefined ? current.slug : data.slug || resolveSlug(undefined, data.name ?? current.name, baseSlugSchema);
		await assertCategorySlug(locale, slug, id);
		if (locale !== current.locale) await assertLanguageFree(current.translation_group, locale);
		await assertParent(data.parent_id === undefined ? current.parent_id : data.parent_id, locale, id);

		return categoryRepository.update(id, {
			...data,
			slug,
			description: data.description === undefined ? undefined : blankToNull(data.description),
		});
	},

	/** Its posts and subcategories stay, without a category */
	async remove(id: string) {
		await findCategory(id);
		await categoryRepository.delete(id);
	},
};

// ---------- gallery albums and download collections ----------

type TKind = 'album' | 'download';

class CollectionService {
	constructor(
		private readonly kind: TKind,
		private readonly noun: string,
	) {}

	async getAll({ page = 1, limit = 10, search, status }: { page?: number; limit?: number; search?: string; status?: TContentStatus }) {
		const filter = { kind: this.kind, search, status };
		const [groups, total] = await Promise.all([collectionRepository.findGroups({ ...filter, page, limit }), collectionRepository.countGroups(filter)]);
		const versions = groups.length ? await collectionRepository.findByGroups(groups) : [];
		const data = groups.map((group) => {
			const translations = versions.filter((row) => row.translation_group === group);

			return { ...(translations.find((row) => row.locale === DEFAULT_CONTENT_LOCALE) ?? translations[0]), translations };
		});

		return { data, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
	}

	async getById(id: string) {
		const row = await collectionRepository.findById(this.kind, id);
		if (!row) throw new NotFoundError(this.noun);

		return row;
	}

	async create({ translation_of, ...data }: TCreateCollectionRequest & { created_by?: string }) {
		const slug = data.slug || resolveSlug(undefined, data.title, baseSlugSchema);
		const named = translation_of ? await this.getById(translation_of) : undefined;
		if (named) await this.assertLanguageFree(named.translation_group, data.locale);
		await this.assertSlug(data.locale, slug);
		// Without being told, a collection with the same address in another language is the same one
		const source = named ?? (await this.findTwin(slug, data.locale));

		return collectionRepository.create({
			...data,
			kind: this.kind,
			translation_group: source?.translation_group,
			slug,
			...this.optional(data),
			updated_by: data.created_by,
		});
	}

	async update(id: string, data: TUpdateCollectionRequest & { updated_by?: string }) {
		const current = await this.getById(id);
		const locale = data.locale ?? current.locale;
		const slug = data.slug === undefined ? current.slug : data.slug || resolveSlug(undefined, data.title ?? current.title, baseSlugSchema);
		await this.assertSlug(locale, slug, id);
		if (locale !== current.locale) await this.assertLanguageFree(current.translation_group, locale);

		return collectionRepository.update(id, { ...data, slug, ...this.optional(data) });
	}

	async remove(id: string) {
		await this.getById(id);
		await collectionRepository.delete(id);
	}

	async getPublicList(locale: string = DEFAULT_CONTENT_LOCALE) {
		const rows = await collectionRepository.findAll({ kind: this.kind, status: 'published', locale, page: 1, limit: 60 });

		return rows.map(toPublicCollection);
	}

	async getPublic(slug: string, locale?: string) {
		const rows = await collectionRepository.findAll({ kind: this.kind, status: 'published', slug, page: 1, limit: 10 });
		const exact = rows.find((row) => row.locale === locale);
		const found = exact ?? rows.find((row) => row.locale === DEFAULT_CONTENT_LOCALE) ?? rows[0];
		if (!found) return null;
		const versions = (await collectionRepository.findByGroups([found.translation_group])).filter((row) => row.status === 'published');
		// The version in the visitor's language, which has an address of its own
		const shown = exact || !locale ? found : (versions.find((row) => row.locale === locale) ?? found);
		const { at, alternates } = await addressesOf(versions, (row) => collectionPath(row));

		return { ...toPublicCollection(shown), path: at(shown).path, alternates };
	}

	/** Blank optional inputs are stored as nothing; absent ones are left alone */
	private optional(data: TUpdateCollectionRequest) {
		const keep = (value: string | null | undefined) => (value === undefined ? undefined : blankToNull(value));

		return {
			subtitle: keep(data.subtitle),
			description: keep(data.description),
			location: keep(data.location),
			activity_date: keep(data.activity_date),
		};
	}

	private async findTwin(slug: string, locale: string) {
		for (const match of await collectionRepository.findAll({ kind: this.kind, slug, page: 1, limit: 10 })) {
			const versions = await collectionRepository.findByGroups([match.translation_group]);
			if (!versions.some((row) => row.locale === locale)) return match;
		}
	}

	private async assertLanguageFree(group: string, locale: string) {
		if ((await collectionRepository.findByGroups([group])).some((row) => row.locale === locale)) {
			throw new ConflictError(`This ${this.noun.toLowerCase()} already has a version in that language`);
		}
	}

	private async assertSlug(locale: string, slug: string, excludeId?: string) {
		const [existing] = await collectionRepository.findAll({ kind: this.kind, locale, slug, page: 1, limit: 1 });
		if (existing && existing.id !== excludeId) throw new ConflictError(`Another ${this.noun.toLowerCase()} already uses this address`);
	}
}

export const albumService = new CollectionService('album', 'Album');
export const downloadService = new CollectionService('download', 'Download collection');

// ---------- media library ----------

async function findFolder(id: string) {
	const folder = await mediaRepository.findFolder(id);
	if (!folder) throw new NotFoundError('Folder');

	return folder;
}

async function findAsset(id: string) {
	const asset = await mediaRepository.findAsset(id);
	if (!asset) throw new NotFoundError('File');

	return asset;
}

export const mediaService = {
	folders: () => mediaRepository.folders(),

	async createFolder(data: TFolderRequest & { created_by?: string }) {
		if (data.parent_id) await findFolder(data.parent_id);

		return mediaRepository.createFolder({ ...data, updated_by: data.created_by });
	},

	async renameFolder(id: string, name: string) {
		await findFolder(id);

		return mediaRepository.renameFolder(id, name);
	},

	async removeFolder(id: string) {
		await findFolder(id);
		if (!(await mediaRepository.folderIsEmpty(id))) throw new ConflictError('Empty the folder before deleting it');
		await mediaRepository.deleteFolder(id);
	},

	assets: mediaRepository.assets,

	/** The pages and posts that use a file */
	async assetUsage(id: string) {
		await findAsset(id);

		return mediaUsageRepository.pagesUsing(id);
	},

	async createAsset(data: TCreateAssetRequest & { created_by?: string }) {
		if (data.folder_id) await findFolder(data.folder_id);

		return mediaRepository.createAsset({ ...data, alt_text: blankToNull(data.alt_text), updated_by: data.created_by });
	},

	async updateAsset(id: string, data: TUpdateAssetRequest) {
		await findAsset(id);
		if (data.folder_id) await findFolder(data.folder_id);

		return mediaRepository.updateAsset(id, { ...data, alt_text: data.alt_text === undefined ? undefined : blankToNull(data.alt_text) });
	},

	/** A file that pages still use is kept unless `force` says to remove it anyway: those pages would show a broken picture */
	async removeAsset(id: string, { force = false }: { force?: boolean } = {}) {
		const asset = await findAsset(id);
		if (!force) {
			const users = await mediaUsageRepository.pagesUsing(id);
			if (users.length) {
				const names = users.slice(0, 3).map((page) => `"${page.title}"`).join(', ');
				throw new ConflictError(`This file is used in ${users.length} ${users.length === 1 ? 'page' : 'pages'} (${names}${users.length > 3 ? ', …' : ''}). Take it out there first, or delete it anyway`);
			}
		}

		try {
			await getStorage().delete(asset.path);
		} catch {
			// The file may be gone already; the record should still go
		}
		await mediaRepository.deleteAsset(id);
	},
};
