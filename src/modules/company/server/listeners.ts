import { registerCompanyResolver } from '@/server/request-company';
import { companyService } from './service';

// Roles given for one company apply while the request works in that company, the main one when several are chosen
registerCompanyResolver(async (userId, isAdmin, requested) => (await companyService.getActiveFor(userId, { isAdmin, requested }))[0]?.id ?? null);
