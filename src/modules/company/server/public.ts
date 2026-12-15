// What other modules may use from this one. Everything else in server/ is private.
import { companyRepository } from './repository';
import { companyService } from './service';

export { CompaniesTable, UserCompaniesTable, type TSelectCompany } from './schema';

export const findCompany = (id: string) => companyRepository.findById(id);

/** The companies a user may work in, the default one first, each with what it takes from its parent */
export const getCompaniesOf = (userId: string) => companyService.getAccessOf(userId);
