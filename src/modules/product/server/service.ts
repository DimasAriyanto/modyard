import { NotFoundError, ConflictError, InternalError } from '@/server/errors';
import { productRepository } from './repository';
import { productCategoryRepository } from './category.repository';
import { findCompany } from '@/modules/company/server/public';
import { blankToNull } from '@/libs/string';
import type { TCreateProductRequest, TUpdateProductRequest } from '../contracts';

export class ProductService {
	async getAllProducts(options?: { page?: number; limit?: number; search?: string }) {
		const { page = 1, limit = 10, search } = options || {};

		const [products, total] = await Promise.all([
			productRepository.findAll({ page, limit, search }),
			productRepository.count(search),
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
			price: data.price,
			unit: blankToNull(data.unit),
			category_id: data.category_id,
			company_id: data.company_id,
			is_active: data.is_active,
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
			price: data.price,
			unit: blankToNull(data.unit),
			category_id: data.category_id,
			company_id: data.company_id,
			is_active: data.is_active,
			updated_by: data.updated_by,
		});

		if (!product) {
			throw new InternalError('Failed to update product');
		}

		return product;
	}

	async deleteProduct(id: string) {
		await this.getProductById(id);

		if (!(await productRepository.delete(id))) {
			throw new InternalError('Failed to delete product');
		}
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
