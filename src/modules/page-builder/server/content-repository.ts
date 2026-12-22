/** Categories and collections */
import { and, asc, count, desc, eq, ilike, or, countDistinct, inArray, sql } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import type { TContentStatus } from '../contracts';
import { mediaUsageRepository } from './media-usage';
import { CategoriesTable, CollectionsTable, PagesTable } from './schema';

type TCollectionKind = (typeof CollectionsTable.$inferSelect)['kind'];

const touch = <T extends object>(data: T) => ({ ...data, updated_at: new Date().toISOString() });

export const categoryRepository = {
	async findAll({ locale, search }: { locale?: string; search?: string }) {
		const keyword = `%${search}%`;

		return db
			.select({
				id: CategoriesTable.id,
				locale: CategoriesTable.locale,
				translation_group: CategoriesTable.translation_group,
				parent_id: CategoriesTable.parent_id,
				name: CategoriesTable.name,
				slug: CategoriesTable.slug,
				description: CategoriesTable.description,
				is_active: CategoriesTable.is_active,
				post_count: count(PagesTable.id),
			})
			.from(CategoriesTable)
			.leftJoin(PagesTable, eq(PagesTable.category_id, CategoriesTable.id))
			.where(and(locale ? eq(CategoriesTable.locale, locale) : undefined, search ? or(ilike(CategoriesTable.name, keyword), ilike(CategoriesTable.slug, keyword)) : undefined))
			.groupBy(CategoriesTable.id)
			.orderBy(asc(CategoriesTable.name));
	},

	async findById(id: string) {
		const [row] = await db.select().from(CategoriesTable).where(eq(CategoriesTable.id, id)).limit(1);
		return row;
	},

	findByGroup(group: string) {
		return db.select().from(CategoriesTable).where(eq(CategoriesTable.translation_group, group));
	},

	/** The version of a category in a language, which can be the category itself */
	async findInLocale(id: string, locale: string) {
		const category = await this.findById(id);
		if (!category || category.locale === locale) return category;

		return (await this.findByGroup(category.translation_group)).find((row) => row.locale === locale);
	},

	findAllBySlug(slug: string) {
		return db.select().from(CategoriesTable).where(eq(CategoriesTable.slug, slug)).orderBy(asc(CategoriesTable.locale));
	},

	async findBySlug(locale: string, slug: string) {
		const [row] = await db.select().from(CategoriesTable).where(and(eq(CategoriesTable.locale, locale), eq(CategoriesTable.slug, slug))).limit(1);
		return row;
	},

	async create(data: typeof CategoriesTable.$inferInsert) {
		const [row] = await db.insert(CategoriesTable).values(data).returning();
		return row;
	},

	async update(id: string, data: Partial<typeof CategoriesTable.$inferInsert>) {
		const [row] = await db.update(CategoriesTable).set(touch(data)).where(eq(CategoriesTable.id, id)).returning();
		return row;
	},

	async delete(id: string) {
		await db.delete(CategoriesTable).where(eq(CategoriesTable.id, id));
	},
};

type TCollectionFilter = { kind: TCollectionKind; search?: string; status?: TContentStatus; locale?: string; slug?: string };

function collectionFilter({ kind, search, status, locale, slug }: TCollectionFilter) {
	const keyword = `%${search}%`;

	return and(
		eq(CollectionsTable.kind, kind),
		search ? or(ilike(CollectionsTable.title, keyword), ilike(CollectionsTable.slug, keyword)) : undefined,
		status ? eq(CollectionsTable.status, status) : undefined,
		locale ? eq(CollectionsTable.locale, locale) : undefined,
		slug ? eq(CollectionsTable.slug, slug) : undefined,
	);
}

export const collectionRepository = {
	async findAll({ page, limit, ...filter }: TCollectionFilter & { page: number; limit: number }) {
		return db
			.select()
			.from(CollectionsTable)
			.where(collectionFilter(filter))
			.orderBy(desc(CollectionsTable.activity_date), desc(CollectionsTable.updated_at))
			.limit(limit)
			.offset((page - 1) * limit);
	},

	/** One row per collection whatever its languages, a match in any of them counting */
	async findGroups({ page, limit, ...filter }: TCollectionFilter & { page: number; limit: number }) {
		const rows = await db
			.select({ group: CollectionsTable.translation_group })
			.from(CollectionsTable)
			.where(collectionFilter(filter))
			.groupBy(CollectionsTable.translation_group)
			.orderBy(sql`max(${CollectionsTable.activity_date}) desc`, sql`max(${CollectionsTable.updated_at}) desc`)
			.limit(limit)
			.offset((page - 1) * limit);

		return rows.map((row) => row.group);
	},

	async countGroups(filter: TCollectionFilter) {
		const [{ total }] = await db.select({ total: countDistinct(CollectionsTable.translation_group) }).from(CollectionsTable).where(collectionFilter(filter));
		return total;
	},

	findByGroups(groups: string[]) {
		return db.select().from(CollectionsTable).where(inArray(CollectionsTable.translation_group, groups)).orderBy(asc(CollectionsTable.locale));
	},

	async findById(kind: TCollectionKind, id: string) {
		const [row] = await db.select().from(CollectionsTable).where(and(eq(CollectionsTable.kind, kind), eq(CollectionsTable.id, id))).limit(1);
		return row;
	},

	async create(data: typeof CollectionsTable.$inferInsert) {
		return db.transaction(async (tx) => {
			const [row] = await tx.insert(CollectionsTable).values(data).returning();
			await mediaUsageRepository.replaceForCollection(row, tx);

			return row;
		});
	},

	async update(id: string, data: Partial<typeof CollectionsTable.$inferInsert>) {
		return db.transaction(async (tx) => {
			const [row] = await tx.update(CollectionsTable).set(touch(data)).where(eq(CollectionsTable.id, id)).returning();
			// Only a change of the items can change which files are used
			if (data.items !== undefined) await mediaUsageRepository.replaceForCollection(row, tx);

			return row;
		});
	},

	async delete(id: string) {
		// The usage rows have no foreign key to the collection, so they are cleared with it
		await db.transaction(async (tx) => {
			await mediaUsageRepository.clearForCollection(id, tx);
			await tx.delete(CollectionsTable).where(eq(CollectionsTable.id, id));
		});
	},
};
