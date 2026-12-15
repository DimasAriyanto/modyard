import { settingService } from '@/server/services';
import dayjs, { todayIn } from '@/libs/dayjs';
import type { TModuleSeed } from '@/types/module';
import { listCustomers } from '../../contact/server/public';
import { listProducts } from '../../product/server/public';
import { invoiceRepository } from './repository';
import { invoiceService } from './service';
import { getInvoiceSettlement } from './settlement';

/** Days are relative to today, so the demo always has one overdue and one upcoming invoice */
const INVOICES = [
	{ issued: -30, due: -16, issue: true, quantities: [1, 2] },
	{ issued: -10, due: 4, issue: true, quantities: [3] },
	{ issued: -3, due: 11, issue: true, quantities: [1, 1, 2] },
	{ issued: -1, due: 13, issue: true, quantities: [2] },
	{ issued: 0, due: 14, issue: false, quantities: [1] },
];

const seed: TModuleSeed = async () => {
	if ((await invoiceRepository.count({})) > 0) return 'skipped, already has data';

	const [customers, products, settings] = await Promise.all([
		listCustomers(10),
		listProducts(20),
		settingService.getSettings(),
	]);
	if (!customers.length || !products.length) return 'skipped, needs customers and products';

	const today = todayIn(settings.timezone);
	const day = (offset: number) => dayjs.utc(today).add(offset, 'day').format('YYYY-MM-DD');

	for (const [index, plan] of INVOICES.entries()) {
		const invoice = await invoiceService.createInvoice({
			customer_id: customers[index % customers.length].id,
			issue_date: day(plan.issued),
			due_date: day(plan.due),
			discount: 0,
			tax_rate: 11,
			items: plan.quantities.map((quantity, line) => {
				const product = products[(index + line) % products.length];
				return { product_id: product.id, name: product.name, unit: product.unit, quantity, unit_price: product.price };
			}),
		});
		if (plan.issue) await invoiceService.applyAction(invoice.id, 'issue');
		// A payment module marks invoices paid through its own records instead
		if (index === 3 && !getInvoiceSettlement()) await invoiceService.applyAction(invoice.id, 'pay');
	}

	return `${INVOICES.length} invoices`;
};

export default seed;
