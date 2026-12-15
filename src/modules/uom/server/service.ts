import { ConflictError, NotFoundError, ValidationError } from '@/server/errors';
import { isForeignKeyViolation } from '@/server/utils/db-errors';
import { blankToNull } from '@/libs/string';
import type { TCreateUomRequest, TUpdateUomRequest } from '../contracts';
import { uomRepository } from './repository';

const invalid = (field: string, message: string) => new ValidationError(message, { [field]: [message] });

export const uomService = {
	async getAll({ page = 1, limit = 10, search }: { page?: number; limit?: number; search?: string }) {
		const [data, total] = await Promise.all([uomRepository.findAll({ page, limit, search }), uomRepository.count(search)]);

		return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
	},

	async getById(id: string) {
		const row = await uomRepository.findById(id);
		if (!row) throw new NotFoundError('Unit');

		return row;
	},

	async create(data: TCreateUomRequest & { created_by?: string }) {
		await this.assertNameFree(data.name);
		const conversion = await this.conversionOf(data);

		const row = await uomRepository.create({ ...data, ...conversion, description: blankToNull(data.description), updated_by: data.created_by });

		return this.getById(row.id);
	},

	async update(id: string, data: TUpdateUomRequest & { updated_by?: string }) {
		const current = await this.getById(id);
		if (data.name) await this.assertNameFree(data.name, id);

		// The conversion is checked as a whole, so a change to one half cannot leave the other behind
		const conversion =
			data.base_id !== undefined || data.factor !== undefined
				? await this.conversionOf({ base_id: data.base_id === undefined ? current.base_id : data.base_id, factor: data.factor === undefined ? current.factor : data.factor }, id)
				: {};

		await uomRepository.update(id, {
			...data,
			...conversion,
			description: data.description === undefined ? undefined : blankToNull(data.description),
		});

		return this.getById(id);
	},

	async remove(id: string) {
		await this.getById(id);
		await uomRepository.delete(id).catch((error) => {
			if (isForeignKeyViolation(error)) throw new ConflictError('Other units are multiples of this one. Change them first.');
			throw error;
		});
	},

	/**
	 * A multiple needs a base unit and a factor, a base unit needs neither. The base must itself be a base
	 * unit (no chains of conversions) and a unit that others are multiples of cannot become a multiple.
	 */
	async conversionOf({ base_id, factor }: { base_id?: string | null; factor?: number | null }, ownId?: string) {
		if (!base_id && factor == null) return { base_id: null, factor: null };
		if (!base_id) throw invalid('base_id', 'Choose the base unit this is a multiple of');
		if (factor == null) throw invalid('factor', 'Enter how many of the base unit this equals');
		if (base_id === ownId) throw invalid('base_id', 'A unit cannot be a multiple of itself');

		const base = await uomRepository.findById(base_id);
		if (!base) throw new NotFoundError('Base unit');
		if (base.base_id) throw invalid('base_id', `${base.name} is itself a multiple. Choose its base unit instead.`);
		if (ownId && (await uomRepository.countMultiplesOf(ownId)) > 0) throw invalid('base_id', 'Other units are multiples of this one, so it must stay a base unit');

		return { base_id, factor };
	},

	async assertNameFree(name: string, ownId?: string) {
		const other = await uomRepository.findByName(name.trim());
		if (other && other.id !== ownId) throw new ConflictError('A unit with this name already exists');
	},
};
