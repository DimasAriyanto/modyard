import { inArray } from 'drizzle-orm';
import type { TMediaUsage } from '@/contracts/media';
import { db } from '@/server/databases/client';
import { registerMediaSource } from '@/server/media-usage';
import { ProductsTable } from './schema';

export const PRODUCT_SOURCE = 'product';

/** The photo of a product as the address that `replaceMediaUsage` reads. A photo that is not in the library is ignored there */
export const photoUsage = (imageUrl: string | null | undefined) => (imageUrl ? [{ url: imageUrl, field: 'image_url' }] : []);

registerMediaSource(PRODUCT_SOURCE, async (uses) => {
	const products = await db.select({ id: ProductsTable.id, name: ProductsTable.name, type: ProductsTable.type }).from(ProductsTable).where(inArray(ProductsTable.id, uses.map((use) => use.id)));

	return products.map((product): TMediaUsage => ({
		id: product.id,
		kind: product.type === 'service' ? 'Service' : 'Product',
		title: product.name,
		href: '/gundala-admin/d/product',
		places: ['Photo'],
	}));
});
