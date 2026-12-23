import { and, count, desc, eq, inArray, isNull } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import type { TWebsiteSummary } from '../site-contracts';
import { formRepository } from './form-repository';
import { MediaAssetsTable } from '@/server/databases/schemas';
import { PagesTable } from './schema';

const LIST_SIZE = 5;

const entry = {
	id: PagesTable.id,
	type: PagesTable.type,
	locale: PagesTable.locale,
	title: PagesTable.title,
	updated_at: PagesTable.updated_at,
	published_at: PagesTable.published_at,
};

/** What the website holds and what is unfinished, limited to the kinds of content the user may see */
export async function websiteSummary(can: { page: boolean; post: boolean; media: boolean; form: boolean }): Promise<TWebsiteSummary> {
	const types = (['page', 'post'] as const).filter((type) => can[type]);
	const visible = (status: 'draft' | 'published') => and(isNull(PagesTable.system_role), inArray(PagesTable.type, types), eq(PagesTable.status, status));

	const [counts, media, drafts, published, unread] = await Promise.all([
		types.length
			? db
					.select({ type: PagesTable.type, status: PagesTable.status, total: count() })
					.from(PagesTable)
					.where(and(isNull(PagesTable.system_role), inArray(PagesTable.type, types)))
					.groupBy(PagesTable.type, PagesTable.status)
			: [],
		can.media ? db.select({ total: count() }).from(MediaAssetsTable) : [],
		types.length ? db.select(entry).from(PagesTable).where(visible('draft')).orderBy(desc(PagesTable.updated_at)).limit(LIST_SIZE) : [],
		types.length ? db.select(entry).from(PagesTable).where(visible('published')).orderBy(desc(PagesTable.published_at)).limit(LIST_SIZE) : [],
		can.form ? formRepository.countUnread() : null,
	]);

	const total = (type: 'page' | 'post', status: string) => counts.find((row) => row.type === type && row.status === status)?.total ?? 0;

	return {
		published_pages: can.page ? total('page', 'published') : null,
		published_posts: can.post ? total('post', 'published') : null,
		drafts: types.reduce((sum, type) => sum + total(type, 'draft'), 0),
		media: can.media ? (media[0]?.total ?? 0) : null,
		unread_submissions: unread,
		continue_editing: drafts,
		recently_published: published,
	};
}
