import type { TModuleSeed } from '@/types/module';
import { companyRepository } from './repository';
import { companyService } from './service';

const seed: TModuleSeed = async () => {
	if ((await companyRepository.count()) > 0) return 'skipped, already has data';

	const head = await companyService.create({ code: 'HQ', name: 'Demo Company', legal_name: 'PT Demo Company', legal_form: 'pt', tax_id: '01.234.567.8-901.000', is_taxable: true, currency: 'IDR' });
	await companyService.create({ code: 'HQ-BDG', name: 'Demo Company Bandung', parent_id: head.id });
	await companyService.create({ code: 'HQ-YGY', name: 'Demo Company Yogyakarta', parent_id: head.id });

	return '1 company with 2 branches';
};

export default seed;
