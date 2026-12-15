import { Hono } from 'hono';
import { auth } from '@/server/http/middlewares/auth';
import { checkPermission } from '@/server/http/middlewares/permission';
import { companiesController } from './controller';
import { companyIdParam, createCompanyRequest, setActiveCompaniesRequest, setCompanyUsersRequest, updateCompanyRequest } from './validator';

const requireView = checkPermission('menu.company.view');
const requireManage = checkPermission('menu.company.manage');

export const companiesRoutes = new Hono()
	.use(auth)
	.get('/', requireView, companiesController.index)
	// Any signed-in user may ask which companies they can work in
	.get('/mine', companiesController.mine)
	.put('/active', setActiveCompaniesRequest, companiesController.setActive)
	.get('/:id', requireView, companyIdParam, companiesController.show)
	.get('/:id/users', requireView, companyIdParam, companiesController.users)
	.put('/:id/users', requireManage, companyIdParam, setCompanyUsersRequest, companiesController.setUsers)
	.post('/', requireManage, createCompanyRequest, companiesController.create)
	.put('/:id', requireManage, companyIdParam, updateCompanyRequest, companiesController.update)
	.delete('/:id', requireManage, companyIdParam, companiesController.delete);
