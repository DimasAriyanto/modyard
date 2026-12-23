import { and, asc, count, desc, eq, ilike, inArray, isNull, like, lt, notExists } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { UNUSED_AFTER_DAYS } from '@/contracts/media';
import { recordAudit } from '@/server/audit';
import { MediaAssetsTable, MediaFoldersTable, MediaUsageTable } from '@/server/databases/schemas';

/** Files made before this are old enough to be offered for cleanup */
export const unusedBefore = () => new Date(Date.now() - UNUSED_AFTER_DAYS * 24 * 60 * 60 * 1000).toISOString();

/** Not used by any record: the file has no row in the usage table */
const isUnused = () => notExists(db.select({ one: MediaUsageTable.asset_id }).from(MediaUsageTable).where(eq(MediaUsageTable.asset_id, MediaAssetsTable.id)));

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
	async assets({ page, limit, search, folder_id, images, unused }: { page: number; limit: number; search?: string; folder_id?: string; images?: boolean; unused?: boolean }) {
		// Unused files are listed from every folder, the way a search is
		const where = search ? ilike(MediaAssetsTable.name, `%${search}%`) : unused ? undefined : folder_id ? eq(MediaAssetsTable.folder_id, folder_id) : isNull(MediaAssetsTable.folder_id);
		const filter = and(
			where,
			images ? like(MediaAssetsTable.mime_type, 'image/%') : undefined,
			unused ? and(lt(MediaAssetsTable.created_at, unusedBefore()), isUnused()) : undefined,
		);
		const [rows, [{ total }]] = await Promise.all([
			db.select().from(MediaAssetsTable).where(filter).orderBy(desc(MediaAssetsTable.created_at)).limit(limit).offset((page - 1) * limit),
			db.select({ total: count() }).from(MediaAssetsTable).where(filter),
		]);

		return { rows, total };
	},

	/** Of these files, the ones that nothing uses and that are old enough to be offered for cleanup */
	async findUnusedIds(ids: string[]) {
		const rows = await db.select({ id: MediaAssetsTable.id }).from(MediaAssetsTable).where(and(inArray(MediaAssetsTable.id, ids), lt(MediaAssetsTable.created_at, unusedBefore()), isUnused()));

		return new Set(rows.map((row) => row.id));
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
		await db.transaction(async (tx) => {
			const [asset] = await tx.delete(MediaAssetsTable).where(eq(MediaAssetsTable.id, id)).returning();
			if (asset) await recordAudit(tx, { entity: 'media', entityId: id, action: 'delete', before: asset, fields: ['name', 'path', 'driver', 'mime_type', 'size'] });
		});
	},
};
