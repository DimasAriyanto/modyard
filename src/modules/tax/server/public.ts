// What other modules may use from this one. Everything else in server/ is private.
import { taxRepository } from './repository';

export { TaxesTable, type TSelectTax } from './schema';

export const findTax = (id: string) => taxRepository.findById(id);

/** The active taxes an invoice can pick from, for the company being worked in; the default first */
export const getTaxOptions = () => taxRepository.findOptions();
