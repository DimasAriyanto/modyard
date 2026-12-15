import { ConflictError, NotFoundError } from '@/server/errors';
import { isForeignKeyViolation } from '@/server/utils/db-errors';
import { blankToNull } from '@/libs/string';
import { findCompany } from '@/modules/company/server/public';
import type { TCreateTaxRequest, TUpdateTaxRequest } from '../contracts';
import { taxRepository } from './repository';

export const taxService = {
	async getAll({ page = 1, limit = 10, search }: { page?: number; limit?: number; search?: string }) {
		const [data, total] = await Promise.all([taxRepository.findAll({ page, limit, search }), taxRepository.count(search)]);

		return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
	},

	async getById(id: string) {
		const row = await taxRepository.findById(id);
		if (!row) throw new NotFoundError('Tax');

		return row;
	},

	async create(data: TCreateTaxRequest & { created_by?: string }) {
		await this.assertCompanyExists(data.company_id);

		return taxRepository.create({ ...data, description: blankToNull(data.description), updated_by: data.created_by });
	},

	async update(id: string, data: TUpdateTaxRequest & { updated_by?: string }) {
		await this.getById(id);
		await this.assertCompanyExists(data.company_id);

		return taxRepository.update(id, {
			...data,
			description: data.description === undefined ? undefined : blankToNull(data.description),
		});
	},

	async remove(id: string) {
		await this.getById(id);
		await taxRepository.delete(id).catch((error) => {
			if (isForeignKeyViolation(error)) throw new ConflictError('Tax is used by other records. Deactivate it instead.');
			throw error;
		});
	},

	async assertCompanyExists(companyId: string | null | undefined) {
		if (companyId && !(await findCompany(companyId))) throw new NotFoundError('Company');
	},
};
