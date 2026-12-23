import { and, asc, count, countDistinct, desc, eq, ilike, inArray, lte, ne, or, sql, isNull } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import type { POST_SORTS, TContentStatus, TEntryType } from '../contracts';
import { searchTerms } from '../search-text';
import { mediaUsageRepository } from './media-usage';
import { CategoriesTable, PagesTable, PageVersionsTable, type TInsertPage } from './schema';

type TExecutor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export type TEntryFilter = { type?: TEntryType; search?: string; status?: TContentStatus; category_id?: string };

/** The published version of the page holds every typed word, each as the beginning of a word */
function publishedTextMatches(search: string) {
	const terms = searchTerms(search);
	if (terms.length === 0) return undefined;

	const query = sql`to_tsquery('simple', ${terms.map((term) => `${term}:*`).join(' & ')})`;

	return sql`exists (select 1 from ${PageVersionsTable} where ${PageVersionsTable.page_id} = ${PagesTable.id} and ${PageVersionsTable.version} = ${PagesTable.published_version} and to_tsvector('simple', ${PageVersionsTable.search_text}) @@ ${query})`;
}

function buildFilter({ type, search, status, category_id }: TEntryFilter) {
	const keyword = `%${search}%`;

	return and(
		// A system page is edited from its own list, not found among the pages
		isNull(PagesTable.system_role),
		type ? eq(PagesTable.type, type) : undefined,
		// The title and address of any version, or the words of the published one
		search ? or(ilike(PagesTable.title, keyword), ilike(PagesTable.slug, keyword), publishedTextMatches(search)) : undefined,
		status ? eq(PagesTable.status, status) : undefined,
		category_id ? eq(PagesTable.category_id, category_id) : undefined,
	);
}

/** Published, and for posts, not scheduled for later */
const isLive = (type: TEntryType) =>
	and(
		isNull(PagesTable.system_role),
		eq(PagesTable.type, type),
		eq(PagesTable.status, 'published'),
		type === 'post' ? lte(PagesTable.published_at, new Date().toISOString()) : undefined,
	);

const publishedVersion = and(eq(PageVersionsTable.page_id, PagesTable.id), eq(PageVersionsTable.version, PagesTable.published_version));

const summary = {
	id: PagesTable.id,
	type: PagesTable.type,
	locale: PagesTable.locale,
	translation_group: PagesTable.translation_group,
	title: PagesTable.title,
	slug: PagesTable.slug,
	category_id: PagesTable.category_id,
	category_name: CategoriesTable.name,
	cover_url: PagesTable.cover_url,
	is_home: PagesTable.is_home,
	status: PagesTable.status,
	seo_description: PagesTable.seo_description,
	published_at: PagesTable.published_at,
	updated_at: PagesTable.updated_at,
};

export const pageRepository = {
	/** The groups of one page of the list: a content counts once, whatever its languages */
	async findGroups({ page, limit, ...filter }: TEntryFilter & { page: number; limit: number }) {
		const rows = await db
			.select({ group: PagesTable.translation_group })
			.from(PagesTable)
			.where(buildFilter(filter))
			.groupBy(PagesTable.translation_group)
			.orderBy(sql`bool_or(${PagesTable.is_home}) desc`, sql`max(${PagesTable.updated_at}) desc`)
			.limit(limit)
			.offset((page - 1) * limit);

		return rows.map((row) => row.group);
	},

	async countGroups(filter: TEntryFilter = {}) {
		const [result] = await db.select({ total: countDistinct(PagesTable.translation_group) }).from(PagesTable).where(buildFilter(filter));

		return result.total;
	},

	/** Every language of the groups, without the documents, which can be large */
	async findByGroups(groups: string[]) {
		if (groups.length === 0) return [];

		return db
			.select(summary)
			.from(PagesTable)
			.leftJoin(CategoriesTable, eq(CategoriesTable.id, PagesTable.category_id))
			.where(inArray(PagesTable.translation_group, groups))
			.orderBy(asc(PagesTable.locale));
	},

	async count(filter: TEntryFilter = {}) {
		const [result] = await db.select({ total: count() }).from(PagesTable).where(buildFilter(filter));

		return result.total;
	},

	async findById(id: string, executor: TExecutor = db) {
		const [page] = await executor.select().from(PagesTable).where(eq(PagesTable.id, id)).limit(1);

		return page;
	},

	/** Locks the row until the transaction ends */
	async lockById(id: string, executor: TExecutor) {
		const [page] = await executor.select().from(PagesTable).where(eq(PagesTable.id, id)).limit(1).for('update');

		return page;
	},

	async findBySlug(type: TEntryType, locale: string, slug: string) {
		const [page] = await db
			.select({ id: PagesTable.id })
			.from(PagesTable)
			.where(and(eq(PagesTable.type, type), eq(PagesTable.locale, locale), eq(PagesTable.slug, slug)))
			.limit(1);

		return page;
	},

	/** The content at this address in another language, which does not have `locale` yet */
	async findTwinGroup(type: TEntryType, locale: string, slug: string) {
		const rows = await db
			.select({ group: PagesTable.translation_group })
			.from(PagesTable)
			.where(and(eq(PagesTable.type, type), eq(PagesTable.slug, slug), ne(PagesTable.locale, locale)))
			.orderBy(asc(PagesTable.locale));

		for (const { group } of rows) {
			const members = await this.findByGroups([group]);
			if (!members.some((member) => member.locale === locale)) return group;
		}
	},

	/** The home page of a language, published or not */
	async findHomeId(locale: string) {
		const [page] = await db
			.select({ id: PagesTable.id })
			.from(PagesTable)
			.where(and(eq(PagesTable.locale, locale), eq(PagesTable.is_home, true)))
			.limit(1);

		return page?.id;
	},

	/** Takes the home flag away from every other page of the language */
	async clearHome(locale: string, exceptId: string | null, executor: TExecutor) {
		await executor
			.update(PagesTable)
			.set({ is_home: false })
			.where(and(eq(PagesTable.locale, locale), eq(PagesTable.is_home, true), exceptId ? ne(PagesTable.id, exceptId) : undefined));
	},

	async create(data: TInsertPage, executor: TExecutor = db) {
		const [page] = await executor.insert(PagesTable).values(data).returning();
		await mediaUsageRepository.replaceForPage(page, executor);

		return page;
	},

	async update(id: string, data: Partial<TInsertPage>, executor: TExecutor = db) {
		const [page] = await executor
			.update(PagesTable)
			.set({ ...data, updated_at: new Date().toISOString() })
			.where(eq(PagesTable.id, id))
			.returning();
		// Only a change of the document or the cover can change which files are used
		if (data.document !== undefined || data.cover_url !== undefined) await mediaUsageRepository.replaceForPage(page, executor);

		return page;
	},

	async delete(id: string) {
		// The usage rows have no foreign key to the page, so they are cleared with it
		await db.transaction(async (tx) => {
			await mediaUsageRepository.clearForPage(id, tx);
			await tx.delete(PagesTable).where(eq(PagesTable.id, id));
		});
	},

	async findVersion(pageId: string, version: number) {
		const [row] = await db
			.select()
			.from(PageVersionsTable)
			.where(and(eq(PageVersionsTable.page_id, pageId), eq(PageVersionsTable.version, version)))
			.limit(1);

		return row;
	},

	async nextVersion(pageId: string, executor: TExecutor) {
		const [result] = await executor
			.select({ latest: sql<number>`coalesce(max(${PageVersionsTable.version}), 0)`.mapWith(Number) })
			.from(PageVersionsTable)
			.where(eq(PageVersionsTable.page_id, pageId));

		return result.latest + 1;
	},

	async createVersion(data: typeof PageVersionsTable.$inferInsert, executor: TExecutor) {
		await executor.insert(PageVersionsTable).values(data);
	},

	/** The published copy of the home page, of a slug or of a group, in every language that has one */
	async findPublished(type: TEntryType, target: { slug: string } | { home: true } | { group: string }) {
		return db
			.select({
				id: PagesTable.id,
				translation_group: PagesTable.translation_group,
				title: PageVersionsTable.title,
				seo_description: PageVersionsTable.seo_description,
				document: PageVersionsTable.document,
				updated_at: PageVersionsTable.created_at,
				slug: PagesTable.slug,
				locale: PagesTable.locale,
				is_home: PagesTable.is_home,
				published_at: PagesTable.published_at,
				cover_url: PagesTable.cover_url,
				category_id: PagesTable.category_id,
				category_name: CategoriesTable.name,
				category_slug: CategoriesTable.slug,
			})
			.from(PagesTable)
			.innerJoin(PageVersionsTable, publishedVersion)
			.leftJoin(CategoriesTable, eq(CategoriesTable.id, PagesTable.category_id))
			.where(
				and(
					isLive(type),
					'slug' in target ? eq(PagesTable.slug, target.slug) : 'group' in target ? eq(PagesTable.translation_group, target.group) : eq(PagesTable.is_home, true),
				),
			)
			.orderBy(PagesTable.locale);
	},

	/** The published versions of a system page, one per language */
	async findPublishedSystem(role: string) {
		return db
			.select({ title: PageVersionsTable.title, locale: PagesTable.locale, document: PageVersionsTable.document })
			.from(PagesTable)
			.innerJoin(PageVersionsTable, publishedVersion)
			.where(and(eq(PagesTable.system_role, role), eq(PagesTable.type, 'page'), eq(PagesTable.status, 'published')));
	},

	/** Gives the post versions of a language the category that now exists for it */
	async adoptCategory(sourceId: string, categoryId: string, locale: string) {
		const groups = db.select({ group: PagesTable.translation_group }).from(PagesTable).where(eq(PagesTable.category_id, sourceId));

		await db
			.update(PagesTable)
			.set({ category_id: categoryId })
			.where(and(eq(PagesTable.type, 'post'), eq(PagesTable.locale, locale), isNull(PagesTable.category_id), inArray(PagesTable.translation_group, groups)));
	},

	/** The categories of a language that have at least one post visitors can read */
	async findCategoriesWithPosts(locale: string) {
		return db
			.selectDistinct({ name: CategoriesTable.name, slug: CategoriesTable.slug })
			.from(PagesTable)
			.innerJoin(CategoriesTable, eq(CategoriesTable.id, PagesTable.category_id))
			.where(and(isLive('post'), eq(PagesTable.locale, locale), eq(CategoriesTable.is_active, true)))
			.orderBy(CategoriesTable.name);
	},

	async findPublishedPosts({ locale, category_id, excludeId, search, sort = 'newest', limit, offset = 0 }: { locale: string; category_id?: string; excludeId?: string; search?: string; sort?: (typeof POST_SORTS)[number]; limit: number; offset?: number }) {
		// A percent sign or underscore typed by a visitor is a letter to look for, not a wildcard
		const keyword = search ? `%${search.replace(/[\\%_]/g, '\\$&')}%` : undefined;
		const filter = and(
			isLive('post'),
			eq(PagesTable.locale, locale),
			category_id ? eq(PagesTable.category_id, category_id) : undefined,
			excludeId ? ne(PagesTable.id, excludeId) : undefined,
			keyword ? or(ilike(PageVersionsTable.title, keyword), ilike(PageVersionsTable.seo_description, keyword)) : undefined,
		);
		const order = sort === 'oldest' ? asc(PagesTable.published_at) : sort === 'title' ? asc(PageVersionsTable.title) : desc(PagesTable.published_at);
		const [rows, [{ total }]] = await Promise.all([
			db
				.select({
					title: PageVersionsTable.title,
					seo_description: PageVersionsTable.seo_description,
					slug: PagesTable.slug,
					locale: PagesTable.locale,
					cover_url: PagesTable.cover_url,
					published_at: PagesTable.published_at,
					category_name: CategoriesTable.name,
					category_slug: CategoriesTable.slug,
				})
				.from(PagesTable)
				.innerJoin(PageVersionsTable, publishedVersion)
				.leftJoin(CategoriesTable, eq(CategoriesTable.id, PagesTable.category_id))
				.where(filter)
				.orderBy(order, asc(PagesTable.slug))
				.limit(limit)
				.offset(offset),
			// The words are looked for in the published version, so the count joins it too
			db.select({ total: count() }).from(PagesTable).innerJoin(PageVersionsTable, publishedVersion).where(filter),
		]);

		return { rows, total };
	},

	/** Published pages and posts of one language whose words begin with every one of the terms, the closest first */
	async searchPublished({ locale, terms, limit, offset = 0 }: { locale: string; terms: string[]; limit: number; offset?: number }) {
		if (terms.length === 0) return { rows: [], total: 0 };

		// The terms are only letters and digits (`searchTerms`), and still go in as a value; `:*` makes the last typed letters a beginning
		const query = sql`to_tsquery('simple', ${terms.map((term) => `${term}:*`).join(' & ')})`;
		const vector = sql`to_tsvector('simple', ${PageVersionsTable.search_text})`;
		const filter = and(
			isNull(PagesTable.system_role),
			eq(PagesTable.status, 'published'),
			eq(PagesTable.locale, locale),
			or(eq(PagesTable.type, 'page'), and(eq(PagesTable.type, 'post'), lte(PagesTable.published_at, new Date().toISOString()))),
			sql`${vector} @@ ${query}`,
		);
		const [rows, [{ total }]] = await Promise.all([
			db
				.select({
					title: PageVersionsTable.title,
					type: PagesTable.type,
					slug: PagesTable.slug,
					is_home: PagesTable.is_home,
					locale: PagesTable.locale,
					search_text: PageVersionsTable.search_text,
				})
				.from(PagesTable)
				.innerJoin(PageVersionsTable, publishedVersion)
				.where(filter)
				.orderBy(desc(sql`ts_rank(${vector}, ${query})`), desc(PagesTable.published_at), asc(PagesTable.slug))
				.limit(limit)
				.offset(offset),
			db.select({ total: count() }).from(PagesTable).innerJoin(PageVersionsTable, publishedVersion).where(filter),
		]);

		return { rows, total };
	},
};
