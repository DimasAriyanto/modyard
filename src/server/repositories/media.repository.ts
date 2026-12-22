import { and, asc, count, desc, eq, ilike, isNull, like } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { MediaAssetsTable, MediaFoldersTable } from '@/server/databases/schemas';

const touch = <T extends object>(data: T) => ({ ...data, updated_at: new Date().toISOString() });

export const mediaRepository = {
	async folders() {
		return db.select().from(MediaFoldersTable).orderBy(asc(MediaFoldersTable.name));
	},

	async findFolder(id: string) {
		const [row] = await db.select().from(MediaFoldersTable).where(eq(MediaFoldersTable.id, id)).limit(1);
		return row;
	},

	async createFolder(data: typeof MediaFoldersTable.$inferInsert) {
		const [row] = await db.insert(MediaFoldersTable).values(data).returning();
		return row;
	},

	async renameFolder(id: string, name: string) {
		const [row] = await db.update(MediaFoldersTable).set(touch({ name })).where(eq(MediaFoldersTable.id, id)).returning();
		return row;
	},

	async folderIsEmpty(id: string) {
		const [[assets], [folders]] = await Promise.all([
			db.select({ total: count() }).from(MediaAssetsTable).where(eq(MediaAssetsTable.folder_id, id)),
			db.select({ total: count() }).from(MediaFoldersTable).where(eq(MediaFoldersTable.parent_id, id)),
		]);

		return assets.total + folders.total === 0;
	},

	async deleteFolder(id: string) {
		await db.delete(MediaFoldersTable).where(eq(MediaFoldersTable.id, id));
	},

	/** A search looks through every folder, otherwise only the given one is listed */
	async assets({ page, limit, search, folder_id, images }: { page: number; limit: number; search?: string; folder_id?: string; images?: boolean }) {
		const filter = and(
			search ? ilike(MediaAssetsTable.name, `%${search}%`) : folder_id ? eq(MediaAssetsTable.folder_id, folder_id) : isNull(MediaAssetsTable.folder_id),
			images ? like(MediaAssetsTable.mime_type, 'image/%') : undefined,
		);
		const [rows, [{ total }]] = await Promise.all([
			db.select().from(MediaAssetsTable).where(filter).orderBy(desc(MediaAssetsTable.created_at)).limit(limit).offset((page - 1) * limit),
			db.select({ total: count() }).from(MediaAssetsTable).where(filter),
		]);

		return { rows, total };
	},

	async findAsset(id: string) {
		const [row] = await db.select().from(MediaAssetsTable).where(eq(MediaAssetsTable.id, id)).limit(1);
		return row;
	},

	async findAssetByHash(hash: string) {
		const [row] = await db.select().from(MediaAssetsTable).where(eq(MediaAssetsTable.hash, hash)).limit(1);
		return row;
	},

	/** A folder at the top level with this name */
	async findRootFolder(name: string) {
		const [row] = await db.select().from(MediaFoldersTable).where(and(eq(MediaFoldersTable.name, name), isNull(MediaFoldersTable.parent_id))).limit(1);
		return row;
	},

	async createAsset(data: typeof MediaAssetsTable.$inferInsert) {
		const [row] = await db.insert(MediaAssetsTable).values(data).returning();
		return row;
	},

	async updateAsset(id: string, data: Partial<typeof MediaAssetsTable.$inferInsert>) {
		const [row] = await db.update(MediaAssetsTable).set(touch(data)).where(eq(MediaAssetsTable.id, id)).returning();
		return row;
	},

	async deleteAsset(id: string) {
		await db.delete(MediaAssetsTable).where(eq(MediaAssetsTable.id, id));
	},
};
