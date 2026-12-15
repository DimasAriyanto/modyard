// What other modules may use from this one. Everything else in server/ is private.
import { uomRepository } from './repository';

export { UomsTable, type TSelectUom } from './schema';

export const findUom = (id: string) => uomRepository.findById(id);

export const findUomByName = (name: string) => uomRepository.findByName(name);

/** The active units a product can pick from, by name */
export const getUomOptions = () => uomRepository.findOptions();
