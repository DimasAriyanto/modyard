import { Hono } from 'hono';
import { auditController } from '../controllers';
import { auth } from '@/server/http/middlewares/auth';
import { checkPermission } from '@/server/http/middlewares/permission';

// The log is only read: nothing here changes or deletes a row
export const auditRoutes = new Hono()
	.use(auth)
	.get('/entities', checkPermission('menu.audit.view'), auditController.entities)
	.get('/', checkPermission('menu.audit.view'), auditController.index);
