import { idParamSchema } from '@/contracts/common';
import { validateJson, validateParam } from '@/server/http/validators/helper';
import { createCompanySchema, setActiveCompaniesSchema, setCompanyUsersSchema, updateCompanySchema } from '../contracts';

export const createCompanyRequest = validateJson(createCompanySchema);
export const updateCompanyRequest = validateJson(updateCompanySchema);
export const setCompanyUsersRequest = validateJson(setCompanyUsersSchema);
export const setActiveCompaniesRequest = validateJson(setActiveCompaniesSchema);
export const companyIdParam = validateParam(idParamSchema);
