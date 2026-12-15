import { Hono } from 'hono';
import { auth } from '@/server/http/middlewares/auth';
import { checkPermission } from '@/server/http/middlewares/permission';
import { invoicesController } from './controller';
import { invoiceActionRequest, invoiceIdParam, invoiceRequest } from './validator';

const requireView = checkPermission('menu.invoice.view');
const requireManage = checkPermission('menu.invoice.manage');

export const invoicesRoutes = new Hono()
	.use(auth)
	.get('/', requireView, invoicesController.index)
	.get('/summary', requireView, invoicesController.summary)
	.get('/lookup/customers', requireManage, invoicesController.customerOptions)
	.get('/lookup/products', requireManage, invoicesController.productOptions)
	.get('/lookup/taxes', requireManage, invoicesController.taxOptions)
	.get('/:id', requireView, invoiceIdParam, invoicesController.show)
	.post('/', requireManage, invoiceRequest, invoicesController.create)
	.put('/:id', requireManage, invoiceIdParam, invoiceRequest, invoicesController.update)
	.post('/:id/actions', requireManage, invoiceIdParam, invoiceActionRequest, invoicesController.action)
	.delete('/:id', requireManage, invoiceIdParam, invoicesController.delete);
