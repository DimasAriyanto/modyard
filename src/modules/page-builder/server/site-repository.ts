import { and, asc, desc, eq, isNull, lte, ne, or } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import type { TMenuItem, TSeoFields, TSeoTargetType } from '../site-contracts';
import { CategoriesTable, CollectionsTable, MenuGroupsTable, PagesTable, SeoEntriesTable, SiteSettingsTable } from './schema';

type TExecutor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

type TGroupValues = Omit<typeof MenuGroupsTable.$inferInsert, 'id'>;

export const menuRepository = {
	findAll(filter: { locale?: string } = {}) {
		return db
			.select()
			.from(MenuGroupsTable)
			.where(filter.locale ? eq(MenuGroupsTable.locale, filter.locale) : undefined)
			.orderBy(asc(MenuGroupsTable.locale), asc(MenuGroupsTable.placement));
	},

	async findById(id: string) {
		const [row] = await db.select().from(MenuGroupsTable).where(eq(MenuGroupsTable.id, id)).limit(1);

		return row;
	},

	async findByPlacement(locale: string, placement: string, excludeId?: string) {
		const [row] = await db
			.select({ id: MenuGroupsTable.id })
			.from(MenuGroupsTable)
			.where(and(eq(MenuGroupsTable.locale, locale), eq(MenuGroupsTable.placement, placement), excludeId ? ne(MenuGroupsTable.id, excludeId) : undefined))
			.limit(1);

		return row;
	},

	async create(values: TGroupValues) {
		const [row] = await db.insert(MenuGroupsTable).values(values).returning();

		return row;
	},

	async update(id: string, values: Partial<TGroupValues>) {
		const [row] = await db
			.update(MenuGroupsTable)
			.set({ ...values, updated_at: new Date().toISOString() })
			.where(eq(MenuGroupsTable.id, id))
			.returning();

		return row;
	},

	/** `undefined` when someone else saved since that revision */
	async saveItems(id: string, revision: number, items: TMenuItem[], userId?: string) {
		const [row] = await db
			.update(MenuGroupsTable)
			.set({ items, revision: revision + 1, updated_by: userId, updated_at: new Date().toISOString() })
			.where(and(eq(MenuGroupsTable.id, id), eq(MenuGroupsTable.revision, revision)))
			.returning();

		return row;
	},

	async delete(id: string) {
		await db.delete(MenuGroupsTable).where(eq(MenuGroupsTable.id, id));
	},
};

/** Published pages, and posts whose date has come */
const live = () =>
	and(isNull(PagesTable.system_role), eq(PagesTable.status, 'published'), or(eq(PagesTable.type, 'page'), lte(PagesTable.published_at, new Date().toISOString())));

export const targetRepository = {
	/** Every page and post a menu or SEO entry can point at, published or not */
	entries() {
		return db
			.select({ id: PagesTable.id, translation_group: PagesTable.translation_group, type: PagesTable.type, locale: PagesTable.locale, title: PagesTable.title, slug: PagesTable.slug, is_home: PagesTable.is_home })
			.from(PagesTable)
			.where(isNull(PagesTable.system_role))
			.orderBy(asc(PagesTable.title));
	},

	liveEntries() {
		return db
			.select({ id: PagesTable.id, translation_group: PagesTable.translation_group, type: PagesTable.type, locale: PagesTable.locale, slug: PagesTable.slug, is_home: PagesTable.is_home, updated_at: PagesTable.updated_at })
			.from(PagesTable)
			.where(live())
			.orderBy(desc(PagesTable.updated_at));
	},

	categories() {
		return db.select().from(CategoriesTable).orderBy(asc(CategoriesTable.name));
	},

	publishedCollections() {
		return db
			.select({ translation_group: CollectionsTable.translation_group, locale: CollectionsTable.locale, kind: CollectionsTable.kind, slug: CollectionsTable.slug, updated_at: CollectionsTable.updated_at })
			.from(CollectionsTable)
			.where(eq(CollectionsTable.status, 'published'));
	},
};

export const seoRepository = {
	findAll() {
		return db.select().from(SeoEntriesTable).orderBy(asc(SeoEntriesTable.locale), asc(SeoEntriesTable.target_type));
	},

	async findById(id: string) {
		const [row] = await db.select().from(SeoEntriesTable).where(eq(SeoEntriesTable.id, id)).limit(1);

		return row;
	},

	async find(locale: string, type: TSeoTargetType, targetId = '') {
		const [row] = await db
			.select()
			.from(SeoEntriesTable)
			.where(and(eq(SeoEntriesTable.locale, locale), eq(SeoEntriesTable.target_type, type), eq(SeoEntriesTable.target_id, targetId)))
			.limit(1);

		return row;
	},

	/** One entry per target: saving again replaces it */
	async save(locale: string, type: TSeoTargetType, targetId: string, fields: TSeoFields, userId?: string) {
		const [row] = await db
			.insert(SeoEntriesTable)
			.values({ locale, target_type: type, target_id: targetId, fields, created_by: userId, updated_by: userId })
			.onConflictDoUpdate({
				target: [SeoEntriesTable.locale, SeoEntriesTable.target_type, SeoEntriesTable.target_id],
				set: { fields, updated_by: userId, updated_at: new Date().toISOString() },
			})
			.returning();

		return row;
	},

	async delete(id: string) {
		await db.delete(SeoEntriesTable).where(eq(SeoEntriesTable.id, id));
	},

	async deleteForTarget(targetId: string) {
		await db.delete(SeoEntriesTable).where(eq(SeoEntriesTable.target_id, targetId));
	},
};

export const siteSettingRepository = {
	async get(key: string) {
		const [row] = await db.select({ value: SiteSettingsTable.value }).from(SiteSettingsTable).where(eq(SiteSettingsTable.key, key)).limit(1);

		return row?.value;
	},

	async set(key: string, value: unknown, userId?: string, executor: TExecutor = db) {
		await executor
			.insert(SiteSettingsTable)
			.values({ key, value, created_by: userId, updated_by: userId })
			.onConflictDoUpdate({ target: SiteSettingsTable.key, set: { value, updated_by: userId, updated_at: new Date().toISOString() } });
	},
};
