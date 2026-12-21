import { Hono } from 'hono';
import { auth } from '@/server/http/middlewares/auth';
import { checkPermission } from '@/server/http/middlewares/permission';
import { validateJson, validateQuery } from '@/server/http/validators/helper';
import { redirectListQuerySchema, redirectLookupQuerySchema, redirectSchema } from '../redirect-contracts';
import { redirectsController } from './redirect-controller';

const view = checkPermission('menu.redirect.view');
const manage = checkPermission('menu.redirect.manage');
const body = validateJson(redirectSchema);

export const redirectsRoutes = new Hono()
	.get('/public', validateQuery(redirectLookupQuerySchema), redirectsController.lookup)
	.get('/', auth, view, validateQuery(redirectListQuerySchema), redirectsController.index)
	.get('/:id', auth, view, redirectsController.show)
	.post('/', auth, manage, body, redirectsController.create)
	.put('/:id', auth, manage, body, redirectsController.update)
	.delete('/:id', auth, manage, redirectsController.delete);
