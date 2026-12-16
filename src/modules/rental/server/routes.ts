import { Hono } from 'hono';
import { auth } from '@/server/http/middlewares/auth';
import { checkPermission } from '@/server/http/middlewares/permission';
import { rentalsController } from './controller';
import { rentalActionRequest, rentalIdParam, rentalRequest, unitRequest } from './validator';

const requireView = checkPermission('menu.rental.view');
const requireManage = checkPermission('menu.rental.manage');
const requireInvoicing = checkPermission('menu.invoice.manage');

export const rentalsRoutes = new Hono()
	.use(auth)
	.get('/', requireView, rentalsController.index)
	.get('/availability', requireView, rentalsController.availability)
	.get('/free-stock', requireManage, rentalsController.freeStock)
	.get('/summary', requireView, rentalsController.summary)
	.get('/lookup/customers', requireManage, rentalsController.customerOptions)
	.get('/lookup/products', requireManage, rentalsController.productOptions)
	.get('/units', requireView, rentalsController.units)
	.post('/units', requireManage, unitRequest, rentalsController.createUnit)
	.put('/units/:id', requireManage, rentalIdParam, unitRequest, rentalsController.updateUnit)
	.delete('/units/:id', requireManage, rentalIdParam, rentalsController.deleteUnit)
	.get('/:id', requireView, rentalIdParam, rentalsController.show)
	.post('/', requireManage, rentalRequest, rentalsController.create)
	.put('/:id', requireManage, rentalIdParam, rentalRequest, rentalsController.update)
	.post('/:id/actions', requireManage, rentalIdParam, rentalActionRequest, rentalsController.action)
	.post('/:id/invoice', requireManage, requireInvoicing, rentalIdParam, rentalsController.invoice);
