import { Hono } from 'hono';
import { auth } from '@/server/http/middlewares/auth';
import { checkPermission } from '@/server/http/middlewares/permission';
import { uomsController } from './controller';
import { uomIdParam, createUomRequest, updateUomRequest } from './validator';

const requireView = checkPermission('menu.uom.view');
const requireManage = checkPermission('menu.uom.manage');

export const uomsRoutes = new Hono()
	.use(auth)
	.get('/', requireView, uomsController.index)
	.get('/:id', requireView, uomIdParam, uomsController.show)
	.post('/', requireManage, createUomRequest, uomsController.create)
	.put('/:id', requireManage, uomIdParam, updateUomRequest, uomsController.update)
	.delete('/:id', requireManage, uomIdParam, uomsController.delete);
