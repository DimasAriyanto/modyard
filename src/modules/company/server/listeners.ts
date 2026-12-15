import { registerCompanyResolver } from '@/server/request-company';
import { companyService } from './service';

// The companies a request works in: what it asked for among those the user may use, else their default.
// Roles given for one company apply to the first of them, the main company.
registerCompanyResolver(async (userId, isAdmin, requested) => (await companyService.getActiveFor(userId, { isAdmin, requested })).map((company) => company.id));
