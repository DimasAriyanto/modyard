import type { TProductType } from '../contracts';
import { NotFoundError, ConflictError, InternalError } from '@/server/errors';
import { productRepository } from './repository';
import { productCategoryRepository } from './category.repository';
import { findCompany } from '@/modules/company/server/public';
import { findUom, getUomOptions } from '@/modules/uom/server/public';
import { blankToNull } from '@/libs/string';
import type { TCreateProductRequest, TUpdateProductRequest } from '../contracts';

export class ProductService {
	async getAllProducts(options?: { page?: number; limit?: number; search?: string; type?: TProductType }) {
		const { page = 1, limit = 10, search, type } = options || {};

		const [products, total] = await Promise.all([
			productRepository.findAll({ page, limit, search, type }),
			productRepository.count(search, type),
		]);

		return { data: products, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
	}

	async getProductById(id: string) {
		const product = await productRepository.findById(id);

		if (!product) {
			throw new NotFoundError('Product');
		}

		return product;
	}

	async createProduct(data: TCreateProductRequest & { created_by?: string }) {
		const sku = blankToNull(data.sku);
		await this.assertSkuAvailable(sku);
		await this.assertCategoryExists(data.category_id);
		await this.assertCompanyExists(data.company_id);

		return productRepository.create({
			type: data.type,
			sku,
			name: data.name.trim(),
			description: blankToNull(data.description),
			image_url: blankToNull(data.image_url),
			price: data.price,
			...(await this.unitOf(data)),
			category_id: data.category_id,
			company_id: data.company_id,
			is_active: data.is_active,
			show_on_website: data.show_on_website,
			created_by: data.created_by,
		});
	}

	async updateProduct(id: string, data: TUpdateProductRequest & { updated_by?: string }) {
		await this.getProductById(id);

		const sku = blankToNull(data.sku);
		await this.assertSkuAvailable(sku, id);
		await this.assertCategoryExists(data.category_id);
		await this.assertCompanyExists(data.company_id);

		const product = await productRepository.update(id, {
			type: data.type,
			sku,
			name: data.name?.trim(),
			description: blankToNull(data.description),
			// Left out means unchanged; only an empty value removes the photo
			image_url: data.image_url === undefined ? undefined : blankToNull(data.image_url),
			price: data.price,
			...(await this.unitOf(data)),
			category_id: data.category_id,
			company_id: data.company_id,
			is_active: data.is_active,
			show_on_website: data.show_on_website,
			updated_by: data.updated_by,
		});

		if (!product) {
			throw new InternalError('Failed to update product');
		}

		return product;
	}

	async deleteProduct(id: string) {
		await this.getProductById(id);

		const deleted = await productRepository.delete(id).catch((error) => {
			// Another module holds on to the product (a foreign key without cascade)
			if (error?.code === '23503' || error?.cause?.code === '23503') {
				throw new ConflictError('This product is in use. Deactivate it instead.');
			}
			throw error;
		});

		if (!deleted) {
			throw new InternalError('Failed to delete product');
		}
	}

	/** The units a product can pick from */
	getUnitOptions() {
		return getUomOptions();
	}

	/**
	 * A chosen unit wins over typed text: its name is copied into `unit`.
	 * Without `unit_id` the text is kept as it is, so API clients that only send `unit` still work.
	 */
	private async unitOf(data: { unit?: string | null; unit_id?: string | null }) {
		if (!data.unit_id) {
			// Typed text no longer matches a linked unit
			return { unit: blankToNull(data.unit), unit_id: data.unit !== undefined || data.unit_id === null ? null : undefined };
		}

		const uom = await findUom(data.unit_id);
		if (!uom) {
			throw new NotFoundError('Unit');
		}

		return { unit: uom.name, unit_id: uom.id };
	}

	private async assertSkuAvailable(sku: string | null | undefined, excludeId?: string) {
		if (!sku) return;

		const existing = await productRepository.findBySku(sku);
		if (existing && existing.id !== excludeId) {
			throw new ConflictError('SKU already exists');
		}
	}

	private async assertCompanyExists(companyId: string | null | undefined) {
		if (!companyId) return;

		if (!(await findCompany(companyId))) {
			throw new NotFoundError('Company');
		}
	}

	private async assertCategoryExists(categoryId: string | null | undefined) {
		if (!categoryId) return;

		if (!(await productCategoryRepository.findById(categoryId))) {
			throw new NotFoundError('Category');
		}
	}
}

export const productService = new ProductService();
