import { idParamSchema } from '@/contracts/common';
import { createContactSchema, updateContactSchema } from '../contracts';
import { validateJson, validateParam } from '@/server/http/validators/helper';

export const createContactRequest = validateJson(createContactSchema);
export const updateContactRequest = validateJson(updateContactSchema);
export const contactIdParam = validateParam(idParamSchema);
