import { Context } from 'hono';
import { productTypeSchema } from '../contracts';
import { productService } from './service';
import { response, getPaginationParams } from '@/server/http/response';

export const productsController = {
	/**
	 * GET /products
	 * Get products with pagination and search, optionally only one `type`
	 */
	async index(c: Context) {
		const { page, limit, search } = getPaginationParams(c);

		const type = productTypeSchema.safeParse(c.req.query('type')).data;

		const result = await productService.getAllProducts({ page, limit, search, type });

		return response.paginated(c, result.data, {
			page: result.meta.page,
			limit: result.meta.limit,
			total: result.meta.total,
			totalPages: result.meta.pages,
		}, 'OK');
	},

	/**
	 * GET /products/lookup/units
	 * The units the product form offers
	 */
	async unitOptions(c: Context) {
		return response.ok(c, await productService.getUnitOptions());
	},

	/**
	 * GET /products/:id
	 */
	async show(c: Context) {
		const id = c.req.param('id') as string;

		return response.ok(c, await productService.getProductById(id));
	},

	/**
	 * POST /products
	 */
	async create(c: Context) {
		const body = await c.req.json();
		const payload = c.get('user') as { auid: string };

		const product = await productService.createProduct({ ...body, created_by: payload.auid });

		return response.created(c, product, 'Product created successfully');
	},

	/**
	 * PUT /products/:id
	 */
	async update(c: Context) {
		const id = c.req.param('id') as string;
		const body = await c.req.json();
		const payload = c.get('user') as { auid: string };

		const product = await productService.updateProduct(id, { ...body, updated_by: payload.auid });

		return response.ok(c, product, 'Product updated successfully');
	},

	/**
	 * DELETE /products/:id
	 */
	async delete(c: Context) {
		const id = c.req.param('id') as string;
		await productService.deleteProduct(id);

		return response.success(c, 'Product deleted successfully');
	},
};
