import { eq, isNotNull } from 'drizzle-orm';
import { adoptStoredFile } from '@/server/media-index';
import { replaceMediaUsage } from '@/server/media-usage';
import type { TModuleUpgrade } from '@/types/module';
import { PRODUCT_SOURCE, photoUsage } from '../server/media-usage';
import { ProductsTable } from '../server/schema';

/**
 * Version 3: the photo of a product is a file of the media library.
 * A photo uploaded before is brought into the library (a photo that is not one of this app's uploads is left as it is), the
 * product keeps the address that carries the file's id, and the library records that the product uses it.
 * Safe to run again: a photo already in the library only has its usage written again.
 */
const upgrade: TModuleUpgrade = async (tx) => {
	const products = await tx.select({ id: ProductsTable.id, image_url: ProductsTable.image_url }).from(ProductsTable).where(isNotNull(ProductsTable.image_url));

	for (const product of products) {
		const address = await adoptStoredFile(product.image_url, tx);
		if (address && address !== product.image_url) await tx.update(ProductsTable).set({ image_url: address }).where(eq(ProductsTable.id, product.id));
		await replaceMediaUsage({ type: PRODUCT_SOURCE, id: product.id }, photoUsage(address ?? product.image_url), tx);
	}
};

export default upgrade;
