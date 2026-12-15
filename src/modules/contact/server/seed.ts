import type { TModuleSeed } from '@/types/module';
import { contactRepository } from './repository';
import { contactService } from './service';

// `.test` addresses can never reach a real inbox
const CONTACTS = [
	{ name: 'Budi Santoso', email: 'budi@demo.test', phone: '0812-1111-0001', company: 'PT Maju Jaya', address: 'Jl. Merdeka 10, Bandung' },
	{ name: 'Sari Wulandari', email: 'sari@demo.test', phone: '0812-1111-0002', address: 'Jl. Kenanga 4, Yogyakarta' },
	{ name: 'Andi Pratama', email: 'andi@demo.test', phone: '0812-1111-0003', company: 'CV Sinar Abadi' },
	{ name: 'Dewi Lestari', email: 'dewi@demo.test', phone: '0812-1111-0004' },
	{ name: 'Rudi Hartono', email: 'rudi@demo.test', phone: '0812-1111-0005', company: 'Toko Rudi', is_supplier: true },
	{ name: 'Maya Anggraini', email: 'maya@demo.test', phone: '0812-1111-0006' },
	{ name: 'CV Berkah Supplier', email: 'berkah@demo.test', phone: '0812-1111-0007', company: 'CV Berkah Supplier', is_customer: false, is_supplier: true },
];

const seed: TModuleSeed = async () => {
	if ((await contactRepository.count()) > 0) return 'skipped, already has data';

	for (const contact of CONTACTS) {
		await contactService.createContact({ ...contact, is_active: true });
	}

	return `${CONTACTS.length} contacts`;
};

export default seed;
