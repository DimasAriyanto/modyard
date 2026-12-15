// What other modules may use from this one. Everything else in server/ is private.
import { and, eq } from 'drizzle-orm';
import { db } from '@/server/databases/client';
import { contactRepository } from './repository';
import { ContactsTable } from './schema';

export { ContactsTable, type TSelectContact } from './schema';

/** Any contact, whatever it is to us */
export const findContact = (id: string) => contactRepository.findById(id);

/** A contact that is one of our customers; undefined for suppliers that are not also customers */
export const findCustomer = async (id: string) => {
	const [contact] = await db.select().from(ContactsTable).where(and(eq(ContactsTable.id, id), eq(ContactsTable.is_customer, true))).limit(1);

	return contact;
};

/** The newest customers */
export const listCustomers = (limit: number) => contactRepository.findAll({ limit, role: 'customer' });

/** The newest suppliers */
export const listSuppliers = (limit: number) => contactRepository.findAll({ limit, role: 'supplier' });
