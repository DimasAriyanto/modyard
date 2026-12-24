import { Hono } from 'hono';
import { mediaController } from '../controllers';
import { auth } from '@/server/http/middlewares/auth';
import { checkPermission } from '@/server/http/middlewares/permission';
import { validateJson, validateParam, validateQuery } from '@/server/http/validators/helper';
import { idParamSchema } from '@/contracts/common';
import { stockPhotoIdSchema, stockSearchQuerySchema } from '@/contracts/stock-photo';
import { createAssetSchema, deleteAssetQuerySchema, deleteUnusedSchema, folderSchema, updateAssetSchema } from '@/contracts/media';

const view = checkPermission('menu.media.view');
const manage = checkPermission('menu.media.manage');
const idParam = validateParam(idParamSchema);

export const mediaRoutes = new Hono()
	// Open to visitors: it is what the pictures of public pages point to
	.get('/:id/file', idParam, mediaController.file)
	.get('/stock/status', auth, view, mediaController.stockStatus)
	.get('/stock/search', auth, view, validateQuery(stockSearchQuerySchema), mediaController.stockSearch)
	.post('/stock/use', auth, view, validateJson(stockPhotoIdSchema), mediaController.stockUse)
	.get('/', auth, view, mediaController.index)
	.get('/folders', auth, view, mediaController.folders)
	.get('/:id/usage', auth, view, idParam, mediaController.usage)
	.post('/folders', auth, manage, validateJson(folderSchema), mediaController.createFolder)
	.put('/folders/:id', auth, manage, idParam, validateJson(folderSchema), mediaController.renameFolder)
	.delete('/folders/:id', auth, manage, idParam, mediaController.deleteFolder)
	.post('/delete-unused', auth, manage, validateJson(deleteUnusedSchema), mediaController.deleteUnused)
	.post('/', auth, manage, validateJson(createAssetSchema), mediaController.create)
	.put('/:id', auth, manage, idParam, validateJson(updateAssetSchema), mediaController.update)
	.delete('/:id', auth, manage, idParam, validateQuery(deleteAssetQuerySchema), mediaController.delete);
