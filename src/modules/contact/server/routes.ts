import { Hono } from 'hono';
import { contactsController } from './controller';
import { auth } from '@/server/http/middlewares/auth';
import { checkPermission } from '@/server/http/middlewares/permission';
import { createContactRequest, updateContactRequest, contactIdParam } from './validator';

const requireView = checkPermission('menu.contact.view');
const requireManage = checkPermission('menu.contact.manage');

export const contactsRoutes = new Hono()
	.use(auth)
	.get('/', requireView, contactsController.index)
	.get('/:id', requireView, contactIdParam, contactsController.show)
	.post('/', requireManage, createContactRequest, contactsController.create)
	.put('/:id', requireManage, contactIdParam, updateContactRequest, contactsController.update)
	.delete('/:id', requireManage, contactIdParam, contactsController.delete);
