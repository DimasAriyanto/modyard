import { ConflictError, NotFoundError, ValidationError } from '@/server/errors';
import { isForeignKeyViolation } from '@/server/utils/db-errors';
import { blankToNull } from '@/libs/string';
import type { TCompany, TCompanyEffective, TCreateCompanyRequest, TSetCompanyUsersRequest, TUpdateCompanyRequest } from '../contracts';
import { companyRepository } from './repository';
import type { TSelectCompany } from './schema';

const DEFAULTS = { currency: 'IDR', timezone: 'Asia/Jakarta' };

const clean = (data: TCreateCompanyRequest | TUpdateCompanyRequest) => ({
	...data,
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
function chainOf(company: TSelectCompany, byId: Map<string, TSelectCompany>) {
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
		const missing = ids.filter((userId) => !known.has(userId));
		if (missing.length) throw new ValidationError('Some users do not exist');

		// The same user twice keeps the later entry
		await companyRepository.setUsers(id, [...new Map(users.map((user) => [user.user_id, user])).values()]);

		return companyRepository.findUsers(id);
	},

	/** The companies a user may work in, the default one first */
	async getAccessOf(userId: string) {
		const [access, every] = await Promise.all([companyRepository.findAccessOf(userId), companyRepository.findEvery()]);
		const byId = mapOf(every);

		return access
			.flatMap((entry) => (byId.has(entry.company_id) ? [{ company: toCompany(byId.get(entry.company_id)!, byId), is_default: entry.is_default }] : []))
			.filter(({ company }) => company.is_active)
			.sort((a, b) => Number(b.is_default) - Number(a.is_default) || a.company.code.localeCompare(b.company.code));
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
