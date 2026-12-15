import type { TModuleSeed } from '@/types/module';
import { productCategoryService } from './category.service';
import { productRepository } from './repository';
import { findUomByName } from '@/modules/uom/server/public';
import { productService } from './service';

const CATALOGUE = {
	Services: [
		{ type: 'service', sku: 'JS-001', name: 'Haircut', price: 75000, unit: 'Session' },
		{ type: 'service', sku: 'JS-002', name: 'Facial Treatment', price: 150000, unit: 'Session' },
		{ type: 'service', sku: 'JS-003', name: 'Consultation', price: 250000, unit: 'Hour' },
		{ type: 'service', sku: 'JS-004', name: 'Website Build', price: 3500000, unit: 'Package' },
	],
	Goods: [
		{ type: 'product', sku: 'BR-001', name: 'Shampoo 250ml', price: 45000, unit: 'Bottle' },
		{ type: 'product', sku: 'BR-002', name: 'Pomade', price: 65000, unit: 'Piece' },
		{ type: 'product', sku: 'BR-003', name: 'Face Serum', price: 120000, unit: 'Bottle' },
	],
} as const;

const seed: TModuleSeed = async () => {
	if ((await productRepository.count()) > 0) return 'skipped, already has data';

	const existing = await productCategoryService.getAllCategories();
	let total = 0;

	for (const [name, products] of Object.entries(CATALOGUE)) {
		const category = existing.find((candidate) => candidate.name === name) ?? (await productCategoryService.createCategory({ name }));
		for (const product of products) {
			const unit = await findUomByName(product.unit);
			await productService.createProduct({ ...product, unit_id: unit?.id, category_id: category.id, is_active: true });
			total += 1;
		}
	}

	return `${total} products`;
};

export default seed;
