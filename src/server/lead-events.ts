import { defineEvent } from './events';

/** Someone who wrote in, such as through a form on the website */
export type TLead = {
	name: string;
	email: string | null;
	phone: string | null;
	/** Where it came from, in words a person can read, such as the name of the form */
	source: string;
};

/**
 * A person who wrote in should be kept as a contact. It is declared here, not in a module, so that the module that
 * collects leads and the module that keeps contacts do not have to know each other: whichever keeps contacts
 * listens, and tells in `saved` which contact it is. `actor` is who asked, so that the listener can check
 * that this person may add contacts.
 */
export const leadCaptured = defineEvent<{
	lead: TLead;
	actor: { id: string; isAdmin: boolean };
	saved: { contactId: string | null; existing: boolean };
}>();
