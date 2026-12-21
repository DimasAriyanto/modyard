import { ConflictError, NotFoundError } from '@/server/errors';
import { db } from '@/server/databases/client';
import { normalizePath, REDIRECT_MAX_HOPS, type TRedirect, type TRedirectRequest, type TRedirectTarget } from '../redirect-contracts';
import { pageRepository } from './repository';
import { redirectRepository } from './redirect-repository';

type TTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type TRow = NonNullable<Awaited<ReturnType<typeof redirectRepository.findById>>>;

const present = (row: TRow) => ({ ...row, locale: row.locale as TRedirect['locale'] });

const isInternal = (to: string) => to.startsWith('/');

/** Whether a page or post lives at this address, which a redirect would only hide */
async function pageLivesAt(locale: string, path: string) {
	const post = /^\/posts\/([^/]+)$/.exec(path);
	if (post) return !!(await pageRepository.findBySlug('post', locale, post[1]));

	const page = /^\/([^/]+)$/.exec(path);

	return !!page && !!(await pageRepository.findBySlug('page', locale, page[1]));
}

/** The address without its query or anchor, as redirects are matched */
const pathOf = (to: string) => normalizePath(to.split(/[?#]/)[0]);

/** Follows the redirects from an address; stops at a loop or after too many steps */
async function follow(locale: string, from: string): Promise<TRedirectTarget | null> {
	const seen = new Set<string>();
	let current = from;
	let target = '';
	let permanent = true;
	let hops = 0;

	while (hops < REDIRECT_MAX_HOPS) {
		if (seen.has(current)) return null;
		seen.add(current);

		const row = await redirectRepository.findFrom(locale, current);
		if (!row) break;

		permanent &&= row.permanent;
		hops += 1;
		target = row.to_path;
		if (!isInternal(target)) return { to: target, permanent, internal: false };
		current = pathOf(target);
	}

	return hops === 0 ? null : { to: target, permanent, internal: true };
}

export const redirectService = {
	async getAll(search?: string) {
		return (await redirectRepository.findAll(search)).map(present);
	},

	async getById(id: string) {
		return present(await this.require(id));
	},

	/** Where a visitor of a missing address is sent, or nothing */
	async resolve(locale: string, path: string): Promise<TRedirectTarget | null> {
		return follow(locale, normalizePath(path));
	},

	async create(data: TRedirectRequest, userId?: string) {
		await this.check(data);

		return present(await redirectRepository.create({ ...data, to_path: tidy(data.to_path), created_by: userId, updated_by: userId }));
	},

	async update(id: string, data: TRedirectRequest, userId?: string) {
		await this.require(id);
		await this.check(data, id);

		return present(await redirectRepository.update(id, { ...data, to_path: tidy(data.to_path), is_automatic: false, updated_by: userId }));
	},

	async delete(id: string) {
		await this.require(id);
		await redirectRepository.delete(id);
	},

	/**
	 * A page changed its address: the old one now leads to the new one. Whatever led to the old one is pointed
	 * at the new one directly, and a redirect from the new address is dropped because a page lives there now.
	 * Runs inside the transaction of the change itself.
	 */
	async followMove(tx: TTransaction, move: { locale: string; from: string; to: string; userId?: string }) {
		const { locale, from, to, userId } = move;
		if (from === to) return;

		await this.releaseAddress(tx, locale, to);
		for (const row of await redirectRepository.findLeadingTo(locale, from, tx)) {
			await redirectRepository.update(row.id, { to_path: to, updated_by: userId }, tx);
		}

		const existing = await redirectRepository.findFrom(locale, from, tx);
		if (existing) await redirectRepository.update(existing.id, { to_path: to, permanent: true, is_automatic: true, updated_by: userId }, tx);
		else await redirectRepository.create({ locale, from_path: from, to_path: to, permanent: true, is_automatic: true, created_by: userId, updated_by: userId }, tx);
	},

	/** A page now lives at this address, so a redirect from it would only get in the way */
	async releaseAddress(tx: TTransaction, locale: string, path: string) {
		const row = await redirectRepository.findFrom(locale, path, tx);
		if (row) await redirectRepository.delete(row.id, tx);
	},

	/** What a new or changed redirect must not do: lead nowhere, hide a page, repeat an address or run in a circle */
	async check(data: TRedirectRequest, ignoreId?: string) {
		const existing = await redirectRepository.findFrom(data.locale, data.from_path);
		if (existing && existing.id !== ignoreId) throw new ConflictError('This address already has a redirect');
		if (await pageLivesAt(data.locale, data.from_path)) throw new ConflictError('A page lives at this address. Change its address first, or the redirect will never be used');

		// Following the new target must not come back to this address
		if (isInternal(data.to_path)) {
			const target = pathOf(data.to_path);
			const seen = new Set([data.from_path]);
			let current = target;
			for (let hops = 0; hops <= REDIRECT_MAX_HOPS; hops += 1) {
				if (seen.has(current)) throw new ConflictError('This redirect would run in a circle');
				seen.add(current);
				const row = await redirectRepository.findFrom(data.locale, current);
				if (!row || row.id === ignoreId || !isInternal(row.to_path)) break;
				current = pathOf(row.to_path);
			}
		}
	},

	async require(id: string) {
		const row = await redirectRepository.findById(id);
		if (!row) throw new NotFoundError('Redirect');

		return row;
	},
};

/** An address of this site keeps its case; only a trailing slash is dropped */
const tidy = (to: string) => (isInternal(to) && to.length > 1 ? to.replace(/\/+$/, '') || '/' : to);
