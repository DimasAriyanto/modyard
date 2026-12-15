import { Hono } from 'hono';
import { productsController } from './controller';
import { auth } from '@/server/http/middlewares/auth';
import { checkPermission } from '@/server/http/middlewares/permission';
import { createProductRequest, updateProductRequest, productIdParam } from './validator';

const requireView = checkPermission('menu.product.view');
const requireManage = checkPermission('menu.product.manage');

export const productsRoutes = new Hono()
	.use(auth)
	.get('/', requireView, productsController.index)
	.get('/lookup/units', requireManage, productsController.unitOptions)
	.get('/:id', requireView, productIdParam, productsController.show)
	.post('/', requireManage, createProductRequest, productsController.create)
	.put('/:id', requireManage, productIdParam, updateProductRequest, productsController.update)
	.delete('/:id', requireManage, productIdParam, productsController.delete);
