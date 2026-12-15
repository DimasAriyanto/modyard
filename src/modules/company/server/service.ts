import { ConflictError, NotFoundError, ValidationError } from '@/server/errors';
import { isForeignKeyViolation } from '@/server/utils/db-errors';
import { blankToNull } from '@/libs/string';
import type { TCompany, TCompanyEffective, TCreateCompanyRequest, TSetCompanyUsersRequest, TUpdateCompanyRequest } from '../contracts';
import { companyRepository } from './repository';
import type { TSelectCompany } from './schema';

const DEFAULTS = { currency: 'IDR', timezone: 'Asia/Jakarta' };

/** Blank formats mean "use the parent's"; none left means the column is empty */
function cleanFormats(formats: Record<string, string> | null | undefined) {
	if (formats === undefined) return undefined;
	const kept = Object.entries(formats ?? {}).filter(([, format]) => format.trim());

	return kept.length ? Object.fromEntries(kept.map(([type, format]) => [type, format.trim()])) : null;
}

const clean = (data: TCreateCompanyRequest | TUpdateCompanyRequest) => ({
	...data,
	number_formats: cleanFormats(data.number_formats),
	parent_id: data.parent_id === undefined ? undefined : data.parent_id || null,
	legal_name: data.legal_name === undefined ? undefined : blankToNull(data.legal_name),
	legal_form: data.legal_form === undefined ? undefined : blankToNull(data.legal_form),
	tax_id: data.tax_id === undefined ? undefined : blankToNull(data.tax_id),
	address: data.address === undefined ? undefined : blankToNull(data.address),
	phone: data.phone === undefined ? undefined : blankToNull(data.phone),
	email: data.email === undefined ? undefined : blankToNull(data.email)?.toLowerCase() ?? null,
	logo_url: data.logo_url === undefined ? undefined : blankToNull(data.logo_url),
	currency: data.currency === undefined ? undefined : blankToNull(data.currency),
	timezone: data.timezone === undefined ? undefined : blankToNull(data.timezone),
});

/** The company followed by its parent, its parent's parent and so on */
export function chainOf(company: TSelectCompany, byId: Map<string, TSelectCompany>) {
	const chain = [company];
	for (let current = company; current.parent_id; ) {
		const parent = byId.get(current.parent_id);
		if (!parent || chain.includes(parent)) break;
		chain.push(parent);
		current = parent;
	}

	return chain;
}

/** What applies to the company: its own value, else the nearest parent's, else the default */
function effectiveOf(company: TSelectCompany, byId: Map<string, TSelectCompany>): TCompanyEffective {
	const chain = chainOf(company, byId);
	const first = <K extends 'currency' | 'timezone' | 'tax_id' | 'is_taxable'>(key: K) => chain.find((item) => item[key] != null)?.[key] ?? null;

	return {
		currency: first('currency') ?? DEFAULTS.currency,
		timezone: first('timezone') ?? DEFAULTS.timezone,
		tax_id: first('tax_id'),
		is_taxable: first('is_taxable') ?? false,
	};
}

function toCompany(company: TSelectCompany, byId: Map<string, TSelectCompany>): TCompany {
	return {
		...company,
		parent_name: company.parent_id ? (byId.get(company.parent_id)?.name ?? null) : null,
		effective: effectiveOf(company, byId),
	};
}

const mapOf = (rows: TSelectCompany[]) => new Map(rows.map((row) => [row.id, row]));

export const companyService = {
	async getAll({ page = 1, limit = 10, search }: { page?: number; limit?: number; search?: string }) {
		const [rows, total, every] = await Promise.all([
			companyRepository.findAll({ page, limit, search }),
			companyRepository.count(search),
			companyRepository.findEvery(),
		]);
		const byId = mapOf(every);

		return { data: rows.map((row) => toCompany(row, byId)), meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
	},

	async getById(id: string) {
		const row = await companyRepository.findById(id);
		if (!row) throw new NotFoundError('Company');

		return toCompany(row, mapOf(await companyRepository.findEvery()));
	},

	async create(data: TCreateCompanyRequest & { created_by?: string }) {
		await this.assertCodeFree(data.code);
		if (data.parent_id) await this.assertParentExists(data.parent_id);

		const row = await companyRepository.create({ ...clean(data), code: data.code, name: data.name, updated_by: data.created_by });

		return this.getById(row.id);
	},

	async update(id: string, data: TUpdateCompanyRequest & { updated_by?: string }) {
		const current = await companyRepository.findById(id);
		if (!current) throw new NotFoundError('Company');

		if (data.code && data.code !== current.code) await this.assertCodeFree(data.code);
		if (data.parent_id) {
			await this.assertParentExists(data.parent_id);
			await this.assertNotUnderItself(id, data.parent_id);
		}

		await companyRepository.update(id, clean(data));

		return this.getById(id);
	},

	async remove(id: string) {
		await this.getById(id);
		await companyRepository.delete(id).catch((error) => {
			if (isForeignKeyViolation(error)) throw new ConflictError('Company has branches or records. Deactivate it instead.');
			throw error;
		});
	},

	// ---- who may work in a company ----

	async getUsers(id: string) {
		await this.getById(id);

		return companyRepository.findUsers(id);
	},

	async setUsers(id: string, { users }: TSetCompanyUsersRequest) {
		await this.getById(id);

		const ids = [...new Set(users.map((user) => user.user_id))];
		const known = new Set(await companyRepository.findExistingUserIds(ids));
		if (ids.some((userId) => !known.has(userId))) throw new ValidationError('Some users do not exist');

		const roleIds = [...new Set(users.flatMap((user) => user.role_ids ?? []))];
		const knownRoles = new Set(await companyRepository.findExistingRoleIds(roleIds));
		if (roleIds.some((roleId) => !knownRoles.has(roleId))) throw new ValidationError('Some roles do not exist');

		// The same user twice keeps the later entry
		await companyRepository.setUsers(id, [...new Map(users.map((user) => [user.user_id, user])).values()]);

		return companyRepository.findUsers(id);
	},

	/**
	 * The companies a user may work in, the default one first. An admin may work in every active company,
	 * and so may everyone while there is only one: a project with a single company needs no setup.
	 */
	async getAccessOf(userId: string, { isAdmin = false }: { isAdmin?: boolean } = {}) {
		const [rows, every] = await Promise.all([companyRepository.findAccessOf(userId), companyRepository.findEvery()]);
		const byId = mapOf(every);
		const active = every.filter((company) => company.is_active);
		const chosenDefault = rows.find((row) => row.is_default)?.company_id;

		const allowed = isAdmin || active.length === 1 ? active.map((company) => company.id) : rows.map((row) => row.company_id);

		return allowed
			.flatMap((id) => (byId.get(id)?.is_active ? [byId.get(id)!] : []))
			.map((company) => ({ company: toCompany(company, byId), is_default: company.id === chosenDefault }))
			.sort((a, b) => Number(b.is_default) - Number(a.is_default) || a.company.code.localeCompare(b.company.code));
	},

	/**
	 * The companies a request works in: those it asks for (`x-company` header or `company` cookie, ids
	 * separated by commas) that the user may use, else the user's default. The first one is the main company.
	 */
	async getActiveFor(userId: string, options: { isAdmin?: boolean; requested?: string | null }) {
		const access = await this.getAccessOf(userId, options);
		const asked = (options.requested ?? '').split(',').map((id) => id.trim());
		const chosen = asked.flatMap((id) => access.filter((entry) => entry.company.id === id));

		return (chosen.length ? chosen : access.slice(0, 1)).map((entry) => entry.company);
	},

	/** The access list with what the request has selected marked */
	async getMine(userId: string, options: { isAdmin?: boolean; requested?: string | null }) {
		const [access, active] = await Promise.all([this.getAccessOf(userId, options), this.getActiveFor(userId, options)]);
		const selected = new Set(active.map((company) => company.id));

		return access.map((entry) => ({ ...entry, active: selected.has(entry.company.id) }));
	},

	/** Refuses ids the user may not use; returns them in the order given, without repeats */
	async assertAllowed(userId: string, ids: string[], options: { isAdmin?: boolean }) {
		const access = new Set((await this.getAccessOf(userId, options)).map((entry) => entry.company.id));
		const unique = [...new Set(ids)];
		if (unique.some((id) => !access.has(id))) throw new ValidationError('You cannot work in one of these companies');

		return unique;
	},

	// ---- rules ----

	async assertCodeFree(code: string) {
		if (await companyRepository.findByCode(code)) throw new ConflictError('Company code already exists');
	},

	async assertParentExists(parentId: string) {
		if (!(await companyRepository.findById(parentId))) throw new NotFoundError('Parent company');
	},

	/** Moving a company under one of its own branches would cut both off from the tree */
	async assertNotUnderItself(id: string, parentId: string) {
		const byId = mapOf(await companyRepository.findEvery());
		const parent = byId.get(parentId);
		if (parent && chainOf(parent, byId).some((item) => item.id === id)) {
			throw new ConflictError('A company cannot be placed under itself or one of its branches');
		}
	},
};
