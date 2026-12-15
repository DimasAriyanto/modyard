import { NotFoundError, ConflictError, InternalError } from '@/server/errors';
import { contactRepository } from './repository';
import { findCompany } from '@/modules/company/server/public';
import { blankToNull } from '@/libs/string';
import { isForeignKeyViolation } from '@/server/utils/db-errors';
import type { TContactRole, TCreateContactRequest, TUpdateContactRequest } from '../contracts';

export class ContactService {
	async getAllContacts(options?: { page?: number; limit?: number; search?: string; role?: TContactRole }) {
		const { page = 1, limit = 10, search, role } = options || {};

		const [contacts, total] = await Promise.all([
			contactRepository.findAll({ page, limit, search, role }),
			contactRepository.count(search, role),
		]);

		return { data: contacts, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
	}

	async getContactById(id: string) {
		const contact = await contactRepository.findById(id);

		if (!contact) {
			throw new NotFoundError('Contact');
		}

		return contact;
	}

	async createContact(data: TCreateContactRequest & { created_by?: string }) {
		const email = blankToNull(data.email)?.toLowerCase() ?? null;
		await this.assertEmailAvailable(email);
		await this.assertCompanyExists(data.company_id);

		return contactRepository.create({
			name: data.name.trim(),
			email,
			phone: blankToNull(data.phone),
			company: blankToNull(data.company),
			address: blankToNull(data.address),
			notes: blankToNull(data.notes),
			is_customer: data.is_customer,
			is_supplier: data.is_supplier,
			is_active: data.is_active,
			company_id: data.company_id,
			created_by: data.created_by,
		});
	}

	async updateContact(id: string, data: TUpdateContactRequest & { updated_by?: string }) {
		await this.getContactById(id);

		const rawEmail = blankToNull(data.email);
		const email = rawEmail ? rawEmail.toLowerCase() : rawEmail;
		await this.assertEmailAvailable(email, id);
		await this.assertCompanyExists(data.company_id);

		const contact = await contactRepository.update(id, {
			name: data.name?.trim(),
			email,
			phone: blankToNull(data.phone),
			company: blankToNull(data.company),
			address: blankToNull(data.address),
			notes: blankToNull(data.notes),
			is_customer: data.is_customer,
			is_supplier: data.is_supplier,
			is_active: data.is_active,
			company_id: data.company_id,
			updated_by: data.updated_by,
		});

		if (!contact) {
			throw new InternalError('Failed to update contact');
		}

		return contact;
	}

	async deleteContact(id: string) {
		await this.getContactById(id);

		const deleted = await contactRepository.delete(id).catch((error) => {
			if (isForeignKeyViolation(error)) {
				throw new ConflictError('Contact is used by other records. Deactivate the contact instead.');
			}
			throw error;
		});

		if (!deleted) {
			throw new InternalError('Failed to delete contact');
		}
	}

	private async assertCompanyExists(companyId: string | null | undefined) {
		if (!companyId) return;

		if (!(await findCompany(companyId))) {
			throw new NotFoundError('Company');
		}
	}

	private async assertEmailAvailable(email: string | null | undefined, excludeId?: string) {
		if (!email) return;

		const existing = await contactRepository.findByEmail(email);
		if (existing && existing.id !== excludeId) {
			throw new ConflictError('Contact email already exists');
		}
	}
}

export const contactService = new ContactService();
