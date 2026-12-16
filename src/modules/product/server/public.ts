// What other modules may use from this one. Everything else in server/ is private.
import { productRepository } from './repository';
import { productService } from './service';

export { ProductsTable, type TSelectProduct } from './schema';

export const findProduct = (id: string) => productRepository.findById(id);

/** The newest products */
export const listProducts = (limit: number) => productRepository.findAll({ limit });

/** Adds a product on behalf of another module */
export const createProduct = (data: Parameters<typeof productService.createProduct>[0]) => productService.createProduct(data);
