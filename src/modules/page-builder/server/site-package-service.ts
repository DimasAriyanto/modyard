import { ConflictError, NotFoundError } from '@/server/errors';
import { mapElements, type TPageDocument } from '../contracts';
import type { TSitePackagePlan, TSitePackageResult } from '../site-contracts';
import { findSitePackage, SITE_PACKAGES, type TSitePackage } from '../site-packages';
import { buildPageTemplate } from '../templates';
import { formDefinition } from './demo-forms';
import { formRepository } from './form-repository';
import { formService } from './form-service';
import { pageRepository } from './repository';
import { pageService } from './service';
import { menuService } from './site-service';
import { menuRepository } from './site-repository';

/** Puts the form on the page: the template leaves it for someone to choose, a package knows which one */
const withForm = (document: TPageDocument, formId: string): TPageDocument => ({
	sections: document.sections.map((section) => ({
		...section,
		columns: section.columns.map((column) => ({
			...column,
			elements: mapElements(column.elements, (element) => (element.type === 'form' ? { ...element, content: { ...element.content, form_id: formId } } : element)),
		})),
	})),
});

const findForm = async (name: string, locale: string) => (await formRepository.findAll()).find((form) => form.name === name && form.locale === locale);

async function planFor(pack: TSitePackage, locale: string): Promise<TSitePackagePlan> {
	const existing = await Promise.all(pack.pages.map((item) => pageRepository.findBySlug('page', locale, item.slug)));
	const menu = (await menuRepository.findAll({ locale })).find((group) => group.placement === 'header-main');
	const linked = new Set(((menu?.items ?? []) as { target_id: string | null }[]).map((item) => item.target_id));
	// A page that is made now is not in the menu yet; one that exists may be
	const toAdd = pack.pages.filter((_, index) => !existing[index] || !linked.has(existing[index].id)).length;

	return {
		id: pack.id,
		name: pack.name,
		description: pack.description,
		pages: pack.pages.map((item, index) => ({ title: item.title, slug: item.slug, action: existing[index] ? 'skip' : 'create' })),
		form: pack.form ? { name: pack.form.name, action: (await findForm(pack.form.name, locale)) ? 'reuse' : 'create' } : null,
		menu: { action: toAdd === 0 ? 'none' : menu ? 'extend' : 'create', items: toAdd },
	};
}

export const sitePackageService = {
	/** Every package and what it would do in this language */
	list: (locale: string) => Promise.all(SITE_PACKAGES.map((pack) => planFor(pack, locale))),

	/**
	 * Makes the package's pages as drafts, its form and its menu. Can be run again: what exists is left alone and
	 * only what is missing is added. The steps are separate, so a run that stops halfway is finished by running it again
	 */
	async apply(packageId: string, locale: string, userId?: string): Promise<TSitePackageResult> {
		const pack = findSitePackage(packageId);
		if (!pack) throw new NotFoundError('Site package');
		const plan = await planFor(pack, locale);

		let formId: string | null = null;
		if (pack.form) {
			const found = await findForm(pack.form.name, locale);
			const definition = formDefinition(pack.form.name);
			if (!found && !definition) throw new NotFoundError('Form');
			// No recipient, so a package never sends email on its own
			formId = found?.id ?? (await formService.create({ ...definition!, locale: locale as 'id' | 'en', notify_email: '', is_active: true, created_by: userId })).id;
		}

		const created: TSitePackageResult['created_pages'] = [];
		const skipped: string[] = [];
		const inMenu: { id: string; title: string }[] = [];
		const hasHome = !!(await pageRepository.findHomeId(locale));
		let homeTaken = hasHome;

		for (const item of pack.pages) {
			const existing = await pageRepository.findBySlug('page', locale, item.slug);
			if (existing) {
				skipped.push(item.title);
				inMenu.push({ id: existing.id, title: item.title });
				continue;
			}

			const document = buildPageTemplate(item.template);
			const makeHome = !!item.home && !homeTaken;
			try {
				const page = await pageService.create({
					title: item.title,
					slug: item.slug,
					locale: locale as 'id' | 'en',
					is_home: makeHome,
					document: formId && pack.form?.page === item.slug ? withForm(document, formId) : document,
					created_by: userId,
				});
				if (makeHome) homeTaken = true;
				created.push({ id: page.id, title: page.title, slug: page.slug });
				inMenu.push({ id: page.id, title: page.title });
			} catch (error) {
				// The address belongs to something else, such as a post: leave it alone
				if (!(error instanceof ConflictError)) throw error;
				skipped.push(item.title);
			}
		}

		const { added } = await menuService.addPages(locale, inMenu, userId);

		return { plan, created_pages: created, skipped_pages: skipped, menu_items_added: added, form_id: formId };
	},
};
