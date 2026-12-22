import { Hono } from 'hono';
import { authRoutes } from './auth.routes';
import { usersRoutes } from './users.routes';
import { rolesRoutes } from './roles.routes';
import { permissionsRoutes } from './permissions.routes';
import { notificationRoutes } from './notification.routes';
import { uploadRoutes } from './upload.routes';
import { settingsRoutes } from './settings.routes';
import { currencyRoutes } from './currency.routes';
import { auditRoutes } from './audit.routes';
import { mediaRoutes } from './media.routes';
import { moduleRoutes } from '@/modules/_generated/routes';

// Mount routes (chained so the type accumulates for Hono RPC client inference)
export const apiRoutes = new Hono()
	.route('/auths', authRoutes)
	.route('/users', usersRoutes)
	.route('/roles', rolesRoutes)
	.route('/permissions', permissionsRoutes)
	.route('/notifications', notificationRoutes)
	.route('/uploads', uploadRoutes)
	.route('/settings', settingsRoutes)
	.route('/currency', currencyRoutes)
	.route('/audit-logs', auditRoutes)
	.route('/media', mediaRoutes)
	// Installed modules (src/modules)
	.route('/', moduleRoutes);

export { authRoutes, usersRoutes, rolesRoutes, permissionsRoutes, notificationRoutes, uploadRoutes, settingsRoutes, currencyRoutes, auditRoutes, mediaRoutes };
