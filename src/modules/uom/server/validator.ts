import { idParamSchema } from '@/contracts/common';
import { validateJson, validateParam } from '@/server/http/validators/helper';
import { createUomSchema, updateUomSchema } from '../contracts';

export const createUomRequest = validateJson(createUomSchema);
export const updateUomRequest = validateJson(updateUomSchema);
export const uomIdParam = validateParam(idParamSchema);
