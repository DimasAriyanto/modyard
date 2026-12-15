import { idParamSchema } from '@/contracts/common';
import { validateJson, validateParam } from '@/server/http/validators/helper';
import { createTaxSchema, updateTaxSchema } from '../contracts';

export const createTaxRequest = validateJson(createTaxSchema);
export const updateTaxRequest = validateJson(updateTaxSchema);
export const taxIdParam = validateParam(idParamSchema);
