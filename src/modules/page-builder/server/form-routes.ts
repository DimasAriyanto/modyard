import { Hono } from 'hono';
import { auth } from '@/server/http/middlewares/auth';
import { checkPermission } from '@/server/http/middlewares/permission';
import { rateLimit } from '@/server/http/middlewares/rate-limit';
import { turnstileVerify } from '@/server/http/middlewares/turnstile';
import { validateJson } from '@/server/http/validators/helper';
import { leadSchema } from '../form-contracts';
import { formsController } from './form-controller';

const view = checkPermission('menu.form.view');
const manage = checkPermission('menu.form.manage');
const exportCsv = checkPermission('menu.form.export');
// Per visitor and form
const sending = rateLimit({ windowSeconds: 600, max: 10 });

export const formsRoutes = new Hono()
	.post('/public/:id', sending, turnstileVerify, formsController.submit)
	.get('/submissions', auth, view, formsController.submissions)
	.get('/lead-target', auth, view, formsController.leadTarget)
	.post('/submissions/:id/contact', auth, manage, validateJson(leadSchema), formsController.saveAsContact)
	.put('/submissions/:id', auth, manage, formsController.setRead)
	.delete('/submissions/:id', auth, manage, formsController.deleteSubmission)
	.get('/:id/export', auth, exportCsv, formsController.exportSubmissions)
	.get('/', auth, view, formsController.index)
	.get('/:id', auth, view, formsController.show)
	.post('/', auth, manage, formsController.create)
	.put('/:id', auth, manage, formsController.update)
	.delete('/:id', auth, manage, formsController.delete);
