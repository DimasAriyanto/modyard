import { and, eq, isNotNull } from 'drizzle-orm';
import { CONTENT_LOCALES, type TContentLocale } from '@/i18n/config';
import { db } from '@/server/databases/client';
import { SYSTEM_PAGE_ROLES, type TPageDocument, type TSystemPageRole } from '../contracts';
import { createId } from '../ids';
import { PagesTable } from './schema';

type TExecutor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/** What each system page says until someone writes their own, in the language of the visitor */
const STARTING_TEXT: Record<TSystemPageRole, Record<TContentLocale, { title: string; heading: string; text: string; button: string }>> = {
	'not-found': {
		id: { title: 'Halaman tidak ditemukan', heading: 'Halaman tidak ditemukan', text: 'Alamat yang Anda buka tidak ada, atau halamannya sudah dipindahkan.', button: 'Kembali ke beranda' },
		en: { title: 'Page not found', heading: 'Page not found', text: 'The address you opened does not exist, or the page has moved.', button: 'Back to the home page' },
	},
};

export const systemPageSlug = (role: TSystemPageRole) => `system-${role}`;

/** A heading, a line of text and a button back home, centred */
function startingDocument(role: TSystemPageRole, locale: TContentLocale): TPageDocument {
	const { heading, text, button } = STARTING_TEXT[role][locale];

	return {
		sections: [
			{
				id: createId(),
				settings: { background: 'none', padding: 'lg', width: 'narrow' },
				columns: [
					{
						id: createId(),
						width: { desktop: 12, tablet: 12, mobile: 12 },
						elements: [
							{ id: createId(), type: 'text', settings: { align: 'center' }, content: { html: `<h1>${heading}</h1><p>${text}</p>` } },
							{ id: createId(), type: 'button', settings: { align: 'center' }, content: { label: button, url: '/', variant: 'primary', newTab: false } },
						],
					},
				],
			},
		],
	} as TPageDocument;
}

/**
 * Makes the system page of every role in every language that does not have one yet, as a draft: the website keeps its own
 * page until someone publishes theirs. Safe to run again. Answers how many were made
 */
export async function ensureSystemPages(executor: TExecutor = db): Promise<number> {
	const existing = await executor.select({ role: PagesTable.system_role, locale: PagesTable.locale }).from(PagesTable).where(isNotNull(PagesTable.system_role));
	let created = 0;

	for (const role of SYSTEM_PAGE_ROLES) {
		for (const locale of CONTENT_LOCALES) {
			if (existing.some((row) => row.role === role && row.locale === locale)) continue;

			await executor.insert(PagesTable).values({
				type: 'page',
				locale,
				title: STARTING_TEXT[role][locale].title,
				slug: systemPageSlug(role),
				system_role: role,
				document: startingDocument(role, locale),
			});
			created += 1;
		}
	}

	return created;
}

/** The system pages, for the screen that lists them */
export function listSystemPages(executor: TExecutor = db) {
	return executor
		.select({ id: PagesTable.id, role: PagesTable.system_role, locale: PagesTable.locale, title: PagesTable.title, status: PagesTable.status, updated_at: PagesTable.updated_at })
		.from(PagesTable)
		.where(and(isNotNull(PagesTable.system_role), eq(PagesTable.type, 'page')))
		.orderBy(PagesTable.system_role, PagesTable.locale);
}
