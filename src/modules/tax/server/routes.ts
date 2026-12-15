import { Hono } from 'hono';
import { auth } from '@/server/http/middlewares/auth';
import { checkPermission } from '@/server/http/middlewares/permission';
import { taxesController } from './controller';
import { taxIdParam, createTaxRequest, updateTaxRequest } from './validator';

const requireView = checkPermission('menu.tax.view');
const requireManage = checkPermission('menu.tax.manage');

export const taxesRoutes = new Hono()
	.use(auth)
	.get('/', requireView, taxesController.index)
	.get('/:id', requireView, taxIdParam, taxesController.show)
	.post('/', requireManage, createTaxRequest, taxesController.create)
	.put('/:id', requireManage, taxIdParam, updateTaxRequest, taxesController.update)
	.delete('/:id', requireManage, taxIdParam, taxesController.delete);
